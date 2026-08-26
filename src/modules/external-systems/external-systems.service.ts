import { Injectable, BadRequestException, HttpException, InternalServerErrorException, NotFoundException, Logger } from '@nestjs/common';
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
      // En modo "nuevo perfil", solo verificar username (la CI puede ser duplicada intencionalmente)
      const ciForCheck = data.newProfile ? '' : data.ci;
      const emailForCheck = data.newProfile ? undefined : data.email;
      const duplicate = await adapter.checkDuplicate(ciForCheck, data.username, dataSource, emailForCheck);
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

  async searchUserInAllSystems(ci: string) {
    if (!ci || !ci.trim()) {
      throw new BadRequestException('La cedula de identidad es obligatoria');
    }

    const systems = await this.systemsService.findActive();

    const settled = await Promise.allSettled(
      systems.map(async (system) => {
        const adapter = this.adapterRegistry.resolve(system.adaptadorAsociado);
        const dataSource = await this.connectionManager.getConnection(system.id);
        const results = await adapter.searchUser(ci.trim(), dataSource);
        return results.filter((r) => String(r.cedulaIdentidad) === String(ci).trim());
      }),
    );

    return systems.map((system, i) => {
      const outcome = settled[i];
      if (outcome.status === 'fulfilled') {
        return {
          systemId: system.id,
          sistema: system.nombre,
          encontrado: outcome.value.length > 0,
          usuarios: outcome.value,
          error: null,
        };
      }
      this.logger.error(`Error buscando CI ${ci} en ${system.nombre}: ${outcome.reason?.message}`);
      return {
        systemId: system.id,
        sistema: system.nombre,
        encontrado: false,
        usuarios: [],
        error: outcome.reason?.message || 'No se pudo consultar el sistema',
      };
    });
  }

  async searchUser(systemId: string, query: string) {
    if (!query || query.trim().length < 2) {
      throw new BadRequestException('El termino de busqueda debe tener al menos 2 caracteres');
    }
    const system = await this.systemsService.findOne(systemId);
    const adapter = this.adapterRegistry.resolve(system.adaptadorAsociado);
    let dataSource;
    try {
      dataSource = await this.connectionManager.getConnection(systemId);
    } catch (error) {
      throw new InternalServerErrorException(`No se pudo conectar a ${system.nombre}`);
    }
    return adapter.searchUser(query, dataSource);
  }

  async resetExternalPassword(systemId: string, userId: number, operatorId: string) {
    const system = await this.systemsService.findOne(systemId);
    const adapter = this.adapterRegistry.resolve(system.adaptadorAsociado);
    let dataSource;
    try {
      dataSource = await this.connectionManager.getConnection(systemId);
    } catch (error) {
      throw new InternalServerErrorException(`No se pudo conectar a ${system.nombre}`);
    }

    // Buscar usuario por ID directamente para el log
    const rows = await dataSource.query(
      `SELECT id, username, nombre, cedula_identidad AS cedulaIdentidad FROM users WHERE id = ?`,
      [userId],
    );
    if (!rows || rows.length === 0) {
      throw new NotFoundException(`Usuario con ID ${userId} no encontrado en ${system.nombre}`);
    }
    const targetUser = rows[0];

    await adapter.resetPassword(userId, dataSource);

    await this.saveLog({
      systemId,
      cedulaIdentidad: String(targetUser.cedulaIdentidad || 'N/A'),
      usernameCreated: targetUser.username,
      fullName: targetUser.nombre,
      createdById: operatorId,
      externalUserId: userId,
      status: UserSystemLogStatus.PASSWORD_RESET,
      metadata: { action: 'password_reset', system: system.nombre },
    });

    this.logger.log(`Password reset in ${system.nombre} for user ${targetUser.username} (ID: ${userId}) by operator ${operatorId}`);
    return { message: `Contrasena reseteada exitosamente para ${targetUser.username} en ${system.nombre}` };
  }

  async updateExternalUser(systemId: string, userId: number, fields: { cargo?: string; habilitado?: number; nivel?: number; idDepartamento?: number | string }, operatorId: string) {
    if (fields.cargo === undefined && fields.habilitado === undefined && fields.nivel === undefined && fields.idDepartamento === undefined) {
      throw new BadRequestException('Se debe especificar al menos un campo a actualizar');
    }
    if (fields.habilitado !== undefined && fields.habilitado !== 0 && fields.habilitado !== 1) {
      throw new BadRequestException('El campo habilitado debe ser 0 o 1');
    }

    const system = await this.systemsService.findOne(systemId);
    const adapter = this.adapterRegistry.resolve(system.adaptadorAsociado);
    let dataSource;
    try {
      dataSource = await this.connectionManager.getConnection(systemId);
    } catch (error) {
      throw new InternalServerErrorException(`No se pudo conectar a ${system.nombre}`);
    }

    const rows = await dataSource.query(
      `SELECT id, username, nombre, cedula_identidad AS cedulaIdentidad FROM users WHERE id = ?`,
      [userId],
    );
    if (!rows || rows.length === 0) {
      throw new NotFoundException(`Usuario con ID ${userId} no encontrado en ${system.nombre}`);
    }
    const targetUser = rows[0];

    await adapter.updateUser(userId, fields, dataSource);

    await this.saveLog({
      systemId,
      cedulaIdentidad: String(targetUser.cedulaIdentidad || 'N/A'),
      usernameCreated: targetUser.username,
      fullName: targetUser.nombre,
      createdById: operatorId,
      externalUserId: userId,
      status: UserSystemLogStatus.SUCCESS,
      metadata: { action: 'update_user', updatedFields: Object.keys(fields), system: system.nombre },
    });

    this.logger.log(`User updated in ${system.nombre}: ${targetUser.username} (ID: ${userId}) fields=${JSON.stringify(fields)}`);
    return { message: `Usuario ${targetUser.username} actualizado exitosamente en ${system.nombre}` };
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
