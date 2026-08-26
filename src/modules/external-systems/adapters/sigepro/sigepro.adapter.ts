import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ISystemAdapter,
  DuplicateCheckResult,
  SystemFormOptions,
  ExternalUserResult,
  CreateExternalUserDto,
  ExternalUserSearchResult,
} from '../../../../common/interfaces/system-adapter.interface';
import { SigeproUser } from './entities/sigepro-user.entity';
import { SigeproRoleUser } from './entities/sigepro-role-user.entity';
import { SIGEPRO_SYSTEM_NAME, SIGEPRO_DEFAULT_PASSWORD_HASH, SIGEPRO_DEFAULT_ROLE_ID } from './sigepro.constants';
import { getInitials } from '../../../../common/utils/helpers.util';

@Injectable()
export class SigeproAdapter implements ISystemAdapter {
  private readonly logger = new Logger(SigeproAdapter.name);
  readonly systemName = SIGEPRO_SYSTEM_NAME;

  async checkDuplicate(ci: string, username: string, dataSource: DataSource): Promise<DuplicateCheckResult> {
    const ciNumber = parseInt(ci, 10);
    if (!isNaN(ciNumber) && ciNumber > 0) {
      const rows = await dataSource.query(`SELECT id FROM users WHERE cedula_identidad = ? LIMIT 1`, [ciNumber]);
      if (rows.length > 0) return { exists: true, field: 'cedula_identidad' };
    }

    const byUsername = await dataSource.query(`SELECT id FROM users WHERE username = ? LIMIT 1`, [username]);
    if (byUsername.length > 0) return { exists: true, field: 'username' };

    return { exists: false };
  }

  async getFormOptions(dataSource: DataSource): Promise<SystemFormOptions> {
    // Usar queries SQL directas para evitar problemas con columnas desconocidas en entidades
    const safeQuery = async (sql: string) => {
      try { return await dataSource.query(sql); } catch (e) { this.logger.warn(`Query failed: ${e.message}`); return []; }
    };

    const oficinas = await safeQuery('SELECT id, oficina AS nombre FROM oficinas ORDER BY oficina ASC');
    // Mostrar "codigo - descripcion" en el combo (ej: "1 - Director de Area") y enviar el id
    const niveles = await safeQuery("SELECT id, CONCAT(nivel, ' - ', COALESCE(descripcion, '')) AS nombre FROM niveles ORDER BY nivel ASC");

    // departamentos: id_dep es char(2) - no sabemos el nombre exacto de la columna de texto
    // Usar SELECT * y mapear por posicion de columnas (col1=id_dep, col2=nombre)
    const rawDepts = await safeQuery('SELECT * FROM departamentos');
    const departamentos = rawDepts.map((row: any) => {
      const keys = Object.keys(row);
      return { id: parseInt(row[keys[0]], 10), nombre: String(row[keys[1]]) };
    });

    // SIGEPRO tiene un solo rol valido (SIGEPRO_DEFAULT_ROLE_ID = 1).
    // Se hardcodea en createUser, no se expone selector en el formulario.
    return { oficinas, niveles, departamentos, roles: [] };
  }

  async createUser(data: CreateExternalUserDto, dataSource: DataSource): Promise<ExternalUserResult> {
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Hash pre-computado de 708090 (hash_hmac)
      const hashedPassword = SIGEPRO_DEFAULT_PASSWORD_HASH;

      // username proviene directamente del DTO (ya calculado en frontend)
      const username = data.username;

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

      // nombre truncado a 50 caracteres (limite SIGEPRO)
      const nombre = data.fullName.substring(0, 50);

      // id_departamento es varchar - asegurar formato string con padding
      const idDepartamento = data.idDepartamento != null
        ? String(data.idDepartamento).padStart(2, '0')
        : '0';

      // theme = "ACTIVO [EXPEDIDO]" - usado como indicador de estado activo
      const expedido = (data.expedido || '').toUpperCase();
      const theme = expedido ? `ACTIVO ${expedido}` : 'ACTIVO';

      // id_entidad: usar el valor de la gestion actual
      const idEntidad = now.getFullYear();

      const sigeproUser = queryRunner.manager.create(SigeproUser, {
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
        genero: data.genero || undefined,
        prioridad: 0,
        idEntidad,
        superField: 0,
        cedulaIdentidad,
        expedido: data.expedido || undefined,
        theme,
        idDepartamento,
        rolespecialId: 0,
        psw: 2,
        fechaUpdate: null,
      } as any);

      const savedUser = await queryRunner.manager.save(SigeproUser, sigeproUser);

      // Insertar en roles_users — SIGEPRO siempre usa SIGEPRO_DEFAULT_ROLE_ID (1)
      await queryRunner.manager.insert(SigeproRoleUser, {
        userId: savedUser.id,
        roleId: SIGEPRO_DEFAULT_ROLE_ID,
      });

      await queryRunner.commitTransaction();

      this.logger.log(`SIGEPRO user created: ${username} (ID: ${savedUser.id})`);

      return {
        externalUserId: savedUser.id,
        username,
        fullName: data.fullName,
        message: `Usuario creado exitosamente en SIGEPRO con ID ${savedUser.id}`,
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error(`Failed to create SIGEPRO user: ${error.message}`);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async searchUser(query: string, dataSource: DataSource): Promise<ExternalUserSearchResult[]> {
    const q = query.trim();
    const ciNum = parseInt(q, 10);
    const rows = await dataSource.query(
      `SELECT id, username, nombre, cargo, email, habilitado, cedula_identidad AS cedulaIdentidad,
              nivel, id_departamento AS idDepartamento
       FROM users
       WHERE username LIKE ? OR (cedula_identidad = ? AND ? > 0)
       LIMIT 10`,
      [`%${q}%`, isNaN(ciNum) ? 0 : ciNum, isNaN(ciNum) ? 0 : ciNum],
    );
    return rows.map((r: any) => ({
      id: r.id, username: r.username, nombre: r.nombre,
      cargo: r.cargo, email: r.email, habilitado: r.habilitado,
      cedulaIdentidad: r.cedulaIdentidad,
      nivel: r.nivel, idDepartamento: r.idDepartamento,
    }));
  }

  async resetPassword(userId: number, dataSource: DataSource): Promise<void> {
    try {
      await dataSource.query(`UPDATE users SET password = ?, psw = 2 WHERE id = ?`, [SIGEPRO_DEFAULT_PASSWORD_HASH, userId]);
    } catch {
      await dataSource.query(`UPDATE users SET password = ? WHERE id = ?`, [SIGEPRO_DEFAULT_PASSWORD_HASH, userId]);
    }
    this.logger.log(`SIGEPRO password reset for userId ${userId}`);
  }

  async updateUser(userId: number, fields: { cargo?: string; habilitado?: number; nivel?: number; idDepartamento?: number | string }, dataSource: DataSource): Promise<void> {
    const sets: string[] = [];
    const params: any[] = [];
    if (fields.cargo !== undefined) { sets.push('cargo = ?'); params.push(fields.cargo || null); }
    if (fields.habilitado !== undefined) { sets.push('habilitado = ?'); params.push(fields.habilitado); }
    if (fields.nivel !== undefined) { sets.push('nivel = ?'); params.push(fields.nivel); }
    if (fields.idDepartamento !== undefined) { sets.push('id_departamento = ?'); params.push(String(fields.idDepartamento).padStart(2, '0')); }
    if (!sets.length) return;
    params.push(userId);
    await dataSource.query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, params);
    this.logger.log(`SIGEPRO user updated: userId=${userId} fields=${JSON.stringify(fields)}`);
  }
}
