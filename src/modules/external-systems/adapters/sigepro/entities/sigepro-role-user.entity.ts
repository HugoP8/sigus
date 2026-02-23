import { Entity, PrimaryColumn } from 'typeorm';

@Entity('roles_users')
export class SigeproRoleUser {
  @PrimaryColumn({ type: 'int', unsigned: true, name: 'user_id' })
  userId: number;

  @PrimaryColumn({ type: 'int', unsigned: true, name: 'role_id' })
  roleId: number;
}
