import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ISystemAdapter,
  DuplicateCheckResult,
  SystemFormOptions,
  ExternalUserResult,
  CreateExternalUserDto,
} from '../../../../common/interfaces/system-adapter.interface';
import { SigeboUser } from './entities/sigebo-user.entity';
import { SigeboRoleUser } from './entities/sigebo-role-user.entity';
import { SIGEBO_SYSTEM_NAME, SIGEBO_DEFAULT_PASSWORD_HASH, SIGEBO_DEFAULT_ENTIDAD } from './sigebo.constants';
import { getInitials } from '../../../../common/utils/helpers.util';

@Injectable()
export class SigeboAdapter implements ISystemAdapter {
  private readonly logger = new Logger(SigeboAdapter.name);
  readonly systemName = SIGEBO_SYSTEM_NAME;

  async checkDuplicate(ci: string, username: string, dataSource: DataSource): Promise<DuplicateCheckResult> {
    const userRepo = dataSource.getRepository(SigeboUser);

    const ciNumber = parseInt(ci, 10);
    if (!isNaN(ciNumber)) {
      const byCI = await userRepo.findOne({ where: { cedulaIdentidad: ciNumber } });
      if (byCI) return { exists: true, field: 'cedula_identidad' };
    }

    const byUsername = await userRepo.findOne({ where: { username } });
    if (byUsername) return { exists: true, field: 'username' };

    return { exists: false };
  }

  async getFormOptions(dataSource: DataSource): Promise<SystemFormOptions> {
    const safeQuery = async (sql: string) => {
      try { return await dataSource.query(sql); } catch (e) { this.logger.warn(`Query failed: ${e.message}`); return []; }
    };

    // SIGEBO no tiene tabla oficinas
    const oficinas: any[] = [];

    const niveles = await safeQuery('SELECT id, descripcion AS nombre FROM niveles ORDER BY id ASC');

    // departamento (singular) con id_dep char(2) y depto varchar(10)
    const rawDepts = await safeQuery('SELECT id_dep AS id, depto AS nombre FROM departamento ORDER BY id_dep ASC');
    const departamentos = rawDepts.filter((d: any) => d.id !== '0' && d.id !== 0);

    const roles = await safeQuery('SELECT id, description AS nombre FROM roles ORDER BY id ASC');

    return { oficinas, niveles, departamentos, roles };
  }

  async createUser(data: CreateExternalUserDto, dataSource: DataSource): Promise<ExternalUserResult> {
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const hashedPassword = SIGEBO_DEFAULT_PASSWORD_HASH;

      // username = email antes del @
      const username = data.email ? data.email.split('@')[0] : data.username;

      // mosca = iniciales del fullname
      const mosca = getInitials(data.fullName);

      // fecha_creacion = AAAAMMDD como entero
      const now = new Date();
      const fechaCreacion = parseInt(
        now.getFullYear().toString() +
        (now.getMonth() + 1).toString().padStart(2, '0') +
        now.getDate().toString().padStart(2, '0'),
        10,
      );

      // cedula_identidad como entero
      const cedulaIdentidad = parseInt(data.ci, 10) || 0;

      // nombre truncado a 50 caracteres (limite SIGEBO)
      const nombre = data.fullName.substring(0, 50);

      // id_departamento es varchar - asegurar formato string con padding
      const idDepartamento = data.idDepartamento != null
        ? String(data.idDepartamento).padStart(2, '0')
        : '0';

      // genero en minusculas para SIGEBO
      const genero = data.genero ? data.genero.toLowerCase() : 'hombre';

      const sigeboUser = queryRunner.manager.create(SigeboUser, {
        superior: 0,
        idOficina: 0,
        dependencia: 1,
        username,
        password: hashedPassword,
        nombre,
        lastLogin: 0,
        mosca,
        cargo: data.cargo || undefined,
        email: data.email || undefined,
        logins: 0,
        fechaCreacion,
        habilitado: 1,
        nivel: data.idNivel,
        genero,
        prioridad: 0,
        idEntidad: SIGEBO_DEFAULT_ENTIDAD,
        superField: 0,
        cedulaIdentidad,
        expedido: data.expedido || undefined,
        theme: null,
        idDepartamento,
        rolespecialId: 0,
        psw: 1,
        fechaUpdate: null,
        ci: String(cedulaIdentidad),
      } as any);

      const savedUser = await queryRunner.manager.save(SigeboUser, sigeboUser);

      // Insertar en roles_users
      const roleUser = queryRunner.manager.create(SigeboRoleUser, {
        userId: savedUser.id,
        roleId: data.roleId,
      });
      await queryRunner.manager.save(SigeboRoleUser, roleUser);

      await queryRunner.commitTransaction();

      this.logger.log(`SIGEBO user created: ${username} (ID: ${savedUser.id})`);

      return {
        externalUserId: savedUser.id,
        username,
        fullName: data.fullName,
        message: `Usuario creado exitosamente en SIGEBO con ID ${savedUser.id}`,
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error(`Failed to create SIGEBO user: ${error.message}`);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
