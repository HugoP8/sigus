import { Injectable, BadRequestException, HttpException, InternalServerErrorException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SystemsService } from '../systems/systems.service';
import { ConnectionManagerService } from './connection-manager/connection-manager.service';
import { AdapterRegistryService } from './adapters/adapter-registry.service';
import { UserSystemLog, UserSystemLogStatus } from '../audit/entities/user-system-log.entity';
import { CreateExternalUserDto } from '../../common/interfaces/system-adapter.interface';

@Injectable()
export class ExternalSystemsService {
  private readonly logger = new Logger(ExternalSystemsService.name);

  constructor(
    private readonly systemsService: SystemsService,
    private readonly connectionManager: ConnectionManagerService,
    private readonly adapterRegistry: AdapterRegistryService,
    @InjectRepository(UserSystemLog)
    private readonly userSystemLogRepository: Repository<UserSystemLog>,
  ) {}

  async getFormOptions(systemId: string) {
    const system = await this.systemsService.findOne(systemId);
    const adapter = this.adapterRegistry.resolve(system.adaptadorAsociado);

    let dataSource;
    try {
      dataSource = await this.connectionManager.getConnection(systemId);
    } catch (error) {
      this.logger.error(`Error connecting to ${system.nombre}: ${error.message}`);
      throw new InternalServerErrorException(
        `No se pudo conectar a ${system.nombre}. Verifique que el sistema este disponible.`,
      );
    }

    try {
      return await adapter.getFormOptions(dataSource);
    } catch (error) {
      this.logger.error(`Error getting form options from ${system.nombre}: ${error.message}`);
      throw new InternalServerErrorException(
        `Error al obtener opciones de formulario de ${system.nombre}: ${error.message}`,
      );
    }
  }

  async checkDuplicate(systemId: string, ci: string, username: string, email?: string) {
    const system = await this.systemsService.findOne(systemId);
    const adapter = this.adapterRegistry.resolve(system.adaptadorAsociado);

    let dataSource;
    try {
      dataSource = await this.connectionManager.getConnection(systemId);
    } catch (error) {
      this.logger.error(`Error connecting to ${system.nombre}: ${error.message}`);
      throw new InternalServerErrorException(
        `No se pudo conectar a ${system.nombre}. Verifique que el sistema este disponible.`,
      );
    }

    return adapter.checkDuplicate(ci, username, dataSource, email);
  }

  async createUser(systemId: string, data: CreateExternalUserDto, createdById: string) {
    const system = await this.systemsService.findOne(systemId);

    if (!system.estado) {
      throw new BadRequestException(`El sistema ${system.nombre} esta inactivo`);
    }

    // Validate required fields
    if (!data.ci || !data.ci.trim()) {
      throw new BadRequestException('El campo CI es obligatorio');
    }
    if (!data.username || !data.username.trim()) {
      throw new BadRequestException('El campo username es obligatorio');
    }
    if (!data.fullName || !data.fullName.trim()) {
      throw new BadRequestException('El campo nombre completo es obligatorio');
    }

    const adapter = this.adapterRegistry.resolve(system.adaptadorAsociado);

    let dataSource;
    try {
      dataSource = await this.connectionManager.getConnection(systemId);
    } catch (error) {
      this.logger.error(`Connection error for ${system.nombre}: ${error.message}`);

      await this.saveLog({
        systemId,
        cedulaIdentidad: data.ci,
        usernameCreated: data.username,
        fullName: data.fullName,
        createdById,
        status: UserSystemLogStatus.FAILED,
        errorMessage: `Error de conexion: ${error.message}`,
      });

      throw new InternalServerErrorException(
        `No se pudo conectar a la base de datos de ${system.nombre}. Verifique que el sistema este disponible y la configuracion de conexion sea correcta.`,
      );
    }

    // Check duplicates first
    try {
      const duplicate = await adapter.checkDuplicate(data.ci, data.username, dataSource, data.email);
      if (duplicate.exists) {
        const fieldLabel = duplicate.field === 'cedula_identidad' ? 'CI' : duplicate.field === 'email' ? 'email' : 'username';
        await this.saveLog({
          systemId,
          cedulaIdentidad: data.ci,
          usernameCreated: data.username,
          fullName: data.fullName,
          createdById,
          status: UserSystemLogStatus.FAILED,
          errorMessage: `Duplicado encontrado en campo: ${duplicate.field}`,
        });
        throw new BadRequestException(
          `Ya existe un usuario en ${system.nombre} con el mismo ${fieldLabel}`,
        );
      }
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      this.logger.error(`Error checking duplicates in ${system.nombre}: ${error.message}`);
      // Continue with creation attempt even if duplicate check fails
    }

    try {
      const result = await adapter.createUser(data, dataSource);

      await this.saveLog({
        systemId,
        cedulaIdentidad: data.ci,
        usernameCreated: result.username,
        fullName: result.fullName,
        createdById,
        externalUserId: result.externalUserId,
        status: UserSystemLogStatus.SUCCESS,
        metadata: { data },
      });

      this.logger.log(`User created in ${system.nombre}: ${result.username} (ID: ${result.externalUserId})`);
      return result;
    } catch (error) {
      if (error instanceof HttpException) throw error;

      const errorMsg = this.formatDbError(error);
      this.logger.error(`Failed to create user in ${system.nombre}: ${errorMsg}`);

      await this.saveLog({
        systemId,
        cedulaIdentidad: data.ci,
        usernameCreated: data.username,
        fullName: data.fullName,
        createdById,
        status: UserSystemLogStatus.FAILED,
        errorMessage: errorMsg,
      });

      throw new InternalServerErrorException(
        `Error al crear usuario en ${system.nombre}: ${errorMsg}`,
      );
    }
  }

  private formatDbError(error: any): string {
    const msg = error.message || 'Error desconocido';

    // MySQL specific errors
    if (msg.includes('ER_DUP_ENTRY')) {
      return 'Ya existe un registro con los mismos datos (duplicado)';
    }
    if (msg.includes('ER_NO_REFERENCED_ROW') || msg.includes('foreign key constraint')) {
      return 'Referencia invalida: verifique que el rol, oficina, nivel y departamento sean validos';
    }
    if (msg.includes('ER_BAD_NULL_ERROR') || msg.includes('cannot be null')) {
      const match = msg.match(/Column '([^']+)'/);
      const col = match ? match[1] : 'desconocido';
      return `El campo '${col}' es obligatorio y no fue proporcionado`;
    }
    if (msg.includes('ER_DATA_TOO_LONG')) {
      return 'Uno de los campos excede la longitud maxima permitida';
    }
    if (msg.includes('ECONNREFUSED') || msg.includes('ETIMEDOUT') || msg.includes('ENOTFOUND')) {
      return 'No se pudo conectar a la base de datos del sistema externo';
    }
    if (msg.includes('Access denied') || msg.includes('command denied')) {
      return 'Permisos insuficientes en la base de datos. Contacte al administrador para otorgar permisos INSERT.';
    }

    return msg;
  }

  private async saveLog(logData: Partial<UserSystemLog>): Promise<void> {
    try {
      const log = this.userSystemLogRepository.create(logData);
      await this.userSystemLogRepository.save(log);
    } catch (logError) {
      this.logger.error(`Failed to save audit log: ${logError.message}`);
    }
  }
}
