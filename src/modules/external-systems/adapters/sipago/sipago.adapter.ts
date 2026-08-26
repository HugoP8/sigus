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
import { SipagoRoleUser } from './entities/sipago-role-user.entity';
import { SIPAGO_SYSTEM_NAME, SIPAGO_DEFAULT_PASSWORD_HASH, SIPAGO_DEFAULT_ENTIDAD } from './sipago.constants';
import { getInitials } from '../../../../common/utils/helpers.util';

@Injectable()
export class SipagoAdapter implements ISystemAdapter {
  private readonly logger = new Logger(SipagoAdapter.name);
  readonly systemName = SIPAGO_SYSTEM_NAME;

  async checkDuplicate(ci: string, username: string, dataSource: DataSource, email?: string): Promise<DuplicateCheckResult> {
    const ciNumber = parseInt(ci, 10);
    if (!isNaN(ciNumber) && ciNumber > 0) {
      const rows = await dataSource.query(`SELECT id FROM users WHERE cedula_identidad = ? LIMIT 1`, [ciNumber]);
      if (rows.length > 0) return { exists: true, field: 'cedula_identidad' };
    }

    const byUsername = await dataSource.query(`SELECT id FROM users WHERE username = ? LIMIT 1`, [username]);
    if (byUsername.length > 0) return { exists: true, field: 'username' };

    if (email) {
      const byEmail = await dataSource.query(`SELECT id FROM users WHERE email = ? LIMIT 1`, [email]);
      if (byEmail.length > 0) return { exists: true, field: 'email' };
    }

    return { exists: false };
  }

  async getFormOptions(dataSource: DataSource): Promise<SystemFormOptions> {
    const safeQuery = async (sql: string) => {
      try { return await dataSource.query(sql); } catch (e) { this.logger.warn(`Query failed: ${e.message}`); return []; }
    };

    // Oficinas filtradas por id_entidad=13 (AEV). Interpolacion directa porque es constante numerica.
    const oficinas = await safeQuery(
      `SELECT id, oficina AS nombre FROM oficinas WHERE id_entidad = ${SIPAGO_DEFAULT_ENTIDAD} ORDER BY oficina ASC`,
    );

    // Niveles: intentar con CONCAT nivel+descripcion, fallback a solo nivel, fallback a SELECT *
    let niveles = await safeQuery(
      "SELECT id, CONCAT(nivel, ' - ', COALESCE(descripcion, '')) AS nombre FROM niveles ORDER BY nivel ASC",
    );
    if (!niveles.length) {
      niveles = await safeQuery('SELECT id, CAST(nivel AS CHAR) AS nombre FROM niveles ORDER BY id ASC');
    }
    if (!niveles.length) {
      const rawNiveles = await safeQuery('SELECT * FROM niveles ORDER BY id ASC');
      niveles = rawNiveles.map((row: any) => {
        const keys = Object.keys(row);
        return { id: row[keys[0]], nombre: String(row[keys[1]] || row[keys[0]]) };
      });
    }

    // Departamentos: intentar con columna 'departamento', fallback a SELECT *
    let departamentos = await safeQuery('SELECT id, departamento AS nombre FROM departamentos ORDER BY departamento ASC');
    if (!departamentos.length) {
      const rawDepts = await safeQuery('SELECT * FROM departamentos');
      departamentos = rawDepts.map((row: any) => {
        const keys = Object.keys(row);
        return { id: row[keys[0]], nombre: String(row[keys[1]]) };
      });
    }

    // En SIPAGO, roles_users siempre usa role_id = 1 (ver documentacion BD SIPAGO).
    // No se expone selector de roles en el formulario.
    return { oficinas, niveles, departamentos, roles: [] };
  }

  async createUser(data: CreateExternalUserDto, dataSource: DataSource): Promise<ExternalUserResult> {
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const hashedPassword = SIPAGO_DEFAULT_PASSWORD_HASH;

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

      // nombre truncado al limite de varchar(100)
      const nombre = data.fullName.substring(0, 100);

      // genero en minusculas (SIPAGO usa 'hombre'/'mujer')
      const genero = data.genero ? data.genero.toLowerCase() : 'hombre';

      const insertResult = await queryRunner.query(
        `INSERT INTO users
           (superior, id_oficina, dependencia, username, password, nombre, last_login,
            mosca, cargo, email, logins, fecha_creacion, habilitado, nivel, genero,
            prioridad, id_entidad, super, cedula_identidad, expedido, theme, depto)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          0, data.idOficina || 0, 1, username, hashedPassword, nombre, 0,
          mosca, data.cargo || null, data.email || null, 0, fechaCreacion, 1,
          data.idNivel || 0, genero, 0, SIPAGO_DEFAULT_ENTIDAD, 0, cedulaIdentidad,
          data.expedido || null, null, data.idDepartamento || 0,
        ],
      );
      const savedId: number = insertResult.insertId;

      // psw / fecha_update / nivel_especial: presentes en algunas versiones de la BD
      try {
        await queryRunner.query(
          `UPDATE users SET psw = 0, fecha_update = ?, nivel_especial = 0 WHERE id = ?`,
          [fechaCreacion, savedId],
        );
      } catch { /* columnas no presentes en esta instalacion */ }

      // En SIPAGO, roles_users siempre usa role_id = 1 (documentacion BD)
      await queryRunner.manager.insert(SipagoRoleUser, {
        userId: savedId,
        roleId: 1,
      });

      await queryRunner.commitTransaction();

      this.logger.log(`SIPAGO user created: ${username} (ID: ${savedId})`);

      return {
        externalUserId: savedId,
        username,
        fullName: data.fullName,
        message: `Usuario creado exitosamente en SIPAGO con ID ${savedId}`,
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error(`Failed to create SIPAGO user: ${error.message}`);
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
              nivel, depto AS idDepartamento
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
      await dataSource.query(`UPDATE users SET password = ?, psw = 0 WHERE id = ?`, [SIPAGO_DEFAULT_PASSWORD_HASH, userId]);
    } catch {
      await dataSource.query(`UPDATE users SET password = ? WHERE id = ?`, [SIPAGO_DEFAULT_PASSWORD_HASH, userId]);
    }
    this.logger.log(`SIPAGO password reset for userId ${userId}`);
  }

  async updateUser(userId: number, fields: { cargo?: string; habilitado?: number; nivel?: number; idDepartamento?: number | string }, dataSource: DataSource): Promise<void> {
    const sets: string[] = [];
    const params: any[] = [];
    if (fields.cargo !== undefined) { sets.push('cargo = ?'); params.push(fields.cargo || null); }
    if (fields.habilitado !== undefined) { sets.push('habilitado = ?'); params.push(fields.habilitado); }
    if (fields.nivel !== undefined) { sets.push('nivel = ?'); params.push(fields.nivel); }
    if (fields.idDepartamento !== undefined) { sets.push('depto = ?'); params.push(Number(fields.idDepartamento) || 0); }
    if (!sets.length) return;
    params.push(userId);
    await dataSource.query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, params);
    this.logger.log(`SIPAGO user updated: userId=${userId} fields=${JSON.stringify(fields)}`);
  }
}
