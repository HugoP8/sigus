import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ISystemAdapter,
  DuplicateCheckResult,
  SystemFormOptions,
  ExternalUserResult,
  CreateExternalUserDto,
} from '../../../../common/interfaces/system-adapter.interface';
import { SimcoUser } from './entities/simco-user.entity';
import { SimcoRoleUser } from './entities/simco-role-user.entity';
import { SIMCO_SYSTEM_NAME, SIMCO_DEFAULT_PASSWORD_HASH, SIMCO_DEFAULT_ENTIDAD } from './simco.constants';
import { getInitials } from '../../../../common/utils/helpers.util';

@Injectable()
export class SimcoAdapter implements ISystemAdapter {
  private readonly logger = new Logger(SimcoAdapter.name);
  readonly systemName = SIMCO_SYSTEM_NAME;

  async checkDuplicate(ci: string, username: string, dataSource: DataSource): Promise<DuplicateCheckResult> {
    const userRepo = dataSource.getRepository(SimcoUser);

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
    // Usar queries SQL directas para evitar problemas con columnas desconocidas en entidades
    const safeQuery = async (sql: string) => {
      try { return await dataSource.query(sql); } catch (e) { this.logger.warn(`Query failed: ${e.message}`); return []; }
    };

    const oficinas = await safeQuery(`SELECT id, oficina AS nombre FROM oficinas WHERE id_entidad = ${SIMCO_DEFAULT_ENTIDAD} ORDER BY oficina ASC`);
    const niveles = await safeQuery('SELECT id, nivel AS nombre FROM niveles ORDER BY nivel ASC');
    const departamentos = await safeQuery('SELECT id, departamento AS nombre FROM departamentos ORDER BY departamento ASC');
    const roles = await safeQuery('SELECT id, name AS nombre FROM roles ORDER BY name ASC');

    return { oficinas, niveles, departamentos, roles };
  }

  async createUser(data: CreateExternalUserDto, dataSource: DataSource): Promise<ExternalUserResult> {
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // SIMCO usa hash_hmac - usamos hash pre-computado de 708090
      const hashedPassword = SIMCO_DEFAULT_PASSWORD_HASH;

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

      // nombre truncado a 50 caracteres (limite SIMCO)
      const nombre = data.fullName.substring(0, 50);

      const simcoUser = queryRunner.manager.create(SimcoUser, {
        superior: 0,
        idOficina: data.idOficina,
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
        genero: data.genero || undefined,
        prioridad: 0,
        idEntidad: SIMCO_DEFAULT_ENTIDAD,
        superField: 0,
        cedulaIdentidad,
        expedido: data.expedido || undefined,
        theme: 'azul',
        departamento: data.idDepartamento,
        psw: 0,
        fechaUpdate: now,
        nivelEspecial: 0,
      } as any);

      const savedUser = await queryRunner.manager.save(SimcoUser, simcoUser);

      // Insertar en roles_users
      const roleUser = queryRunner.manager.create(SimcoRoleUser, {
        userId: savedUser.id,
        roleId: data.roleId,
      });
      await queryRunner.manager.save(SimcoRoleUser, roleUser);

      await queryRunner.commitTransaction();

      this.logger.log(`SIMCO user created: ${username} (ID: ${savedUser.id})`);

      return {
        externalUserId: savedUser.id,
        username,
        fullName: data.fullName,
        message: `Usuario creado exitosamente en SIMCO con ID ${savedUser.id}`,
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error(`Failed to create SIMCO user: ${error.message}`);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
