import { Entity, Column, PrimaryColumn } from 'typeorm';

@Entity('roles_users')
export class CuadroRoleUser {
  @PrimaryColumn({ name: 'user_id', type: 'int', unsigned: true })
  userId: number;

  @PrimaryColumn({ name: 'role_id', type: 'int', unsigned: true })
  roleId: number;
}
