import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ISystemAdapter,
  DuplicateCheckResult,
  SystemFormOptions,
  ExternalUserResult,
  CreateExternalUserDto,
} from '../../../../common/interfaces/system-adapter.interface';
import { CuadroUser } from './entities/cuadro-user.entity';
import { CuadroRoleUser } from './entities/cuadro-role-user.entity';
import { CUADRO_SYSTEM_NAME, CUADRO_DEFAULT_PASSWORD_HASH, CUADRO_DEFAULT_ENTIDAD_OFICINAS } from './cuadro.constants';
import { getInitials } from '../../../../common/utils/helpers.util';

@Injectable()
export class CuadroAdapter implements ISystemAdapter {
  private readonly logger = new Logger(CuadroAdapter.name);
  readonly systemName = CUADRO_SYSTEM_NAME;

  async checkDuplicate(ci: string, username: string, dataSource: DataSource, email?: string): Promise<DuplicateCheckResult> {
    const userRepo = dataSource.getRepository(CuadroUser);

    const ciNumber = parseInt(ci, 10);
    if (!isNaN(ciNumber)) {
      const byCI = await userRepo.findOne({ where: { cedulaIdentidad: ciNumber } });
      if (byCI) return { exists: true, field: 'cedula_identidad' };
    }

    const byUsername = await userRepo.findOne({ where: { username } });
    if (byUsername) return { exists: true, field: 'username' };

    // email tiene UNIQUE KEY en CUADRO - verificar duplicado
    if (email) {
      const byEmail = await userRepo.findOne({ where: { email } });
      if (byEmail) return { exists: true, field: 'email' };
    }

    return { exists: false };
  }

  async getFormOptions(dataSource: DataSource): Promise<SystemFormOptions> {
    const safeQuery = async (sql: string) => {
      try { return await dataSource.query(sql); } catch (e) { this.logger.warn(`Query failed: ${e.message}`); return []; }
    };

    const oficinas = await safeQuery(`SELECT id, oficina AS nombre FROM oficinas WHERE id_entidad = ${CUADRO_DEFAULT_ENTIDAD_OFICINAS} ORDER BY oficina ASC`);
    const niveles = await safeQuery('SELECT id, nivel AS nombre FROM niveles ORDER BY nivel ASC');

    // departamentos: intentar con columna 'departamento', fallback a SELECT *
    let departamentos = await safeQuery('SELECT id, departamento AS nombre FROM departamentos ORDER BY departamento ASC');
    if (!departamentos.length) {
      const rawDepts = await safeQuery('SELECT * FROM departamentos');
      departamentos = rawDepts.map((row: any) => {
        const keys = Object.keys(row);
        return { id: row[keys[0]], nombre: String(row[keys[1]]) };
      });
    }

    const roles = await safeQuery('SELECT id, name AS nombre FROM roles ORDER BY name ASC');

    return { oficinas, niveles, departamentos, roles };
  }

  async createUser(data: CreateExternalUserDto, dataSource: DataSource): Promise<ExternalUserResult> {
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const hashedPassword = CUADRO_DEFAULT_PASSWORD_HASH;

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

      // nombre truncado a 50 caracteres (limite CUADRO)
      const nombre = data.fullName.substring(0, 50);

      // genero en minusculas (CUADRO usa 'hombre'/'mujer')
      const genero = data.genero ? data.genero.toLowerCase() : 'hombre';

      // theme = "ACTIVO [EXPEDIDO]" (patron observado en usuarios existentes)
      const expedido = (data.expedido || '').toUpperCase();
      const theme = expedido ? `ACTIVO ${expedido}` : 'ACTIVO';

      // id_entidad = gestion actual (anio)
      const idEntidad = now.getFullYear();

      const cuadroUser = queryRunner.manager.create(CuadroUser, {
        superior: 0,
        idOficina: data.idOficina || 0,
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
        idEntidad,
        superField: 0,
        cedulaIdentidad,
        expedido: data.expedido || undefined,
        theme,
        departamento: data.idDepartamento,
        tableroAccess: 0,
        tableroRol: 2,
      } as any);

      const savedUser = await queryRunner.manager.save(CuadroUser, cuadroUser);

      // Insertar en roles_users
      const roleUser = queryRunner.manager.create(CuadroRoleUser, {
        userId: savedUser.id,
        roleId: data.roleId,
      });
      await queryRunner.manager.save(CuadroRoleUser, roleUser);

      await queryRunner.commitTransaction();

      this.logger.log(`CUADRO user created: ${username} (ID: ${savedUser.id})`);

      return {
        externalUserId: savedUser.id,
        username,
        fullName: data.fullName,
        message: `Usuario creado exitosamente en CUADRO con ID ${savedUser.id}`,
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error(`Failed to create CUADRO user: ${error.message}`);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
