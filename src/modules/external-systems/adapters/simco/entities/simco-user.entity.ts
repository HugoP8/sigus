import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('users')
export class SimcoUser {
  @PrimaryGeneratedColumn({ type: 'int', unsigned: true })
  id: number;

  @Column({ type: 'int', default: 0 })
  superior: number;

  @Column({ type: 'int', default: 0, name: 'id_oficina' })
  idOficina: number;

  @Column({ type: 'tinyint', default: 1, nullable: true })
  dependencia: number;

  @Column({ type: 'varchar', length: 32 })
  username: string;

  @Column({ type: 'varchar', length: 64 })
  password: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  nombre: string;

  @Column({ type: 'int', unsigned: true, nullable: true, name: 'last_login' })
  lastLogin: number;

  @Column({ type: 'varchar', length: 30, nullable: true })
  mosca: string;

  @Column({ type: 'varchar', length: 90, nullable: true })
  cargo: string;

  @Column({ type: 'varchar', length: 127, nullable: true })
  email: string;

  @Column({ type: 'int', unsigned: true, default: 0 })
  logins: number;

  @Column({ type: 'int', nullable: true, name: 'fecha_creacion' })
  fechaCreacion: number;

  @Column({ type: 'tinyint', default: 1, nullable: true })
  habilitado: number;

  @Column({ type: 'int', default: 2, nullable: true })
  nivel: number;

  @Column({ type: 'varchar', length: 10, default: 'hombre', nullable: true })
  genero: string;

  @Column({ type: 'int', default: 0, nullable: true })
  prioridad: number;

  @Column({ type: 'int', default: 10, nullable: true, name: 'id_entidad' })
  idEntidad: number;

  @Column({ type: 'int', default: 0, nullable: true, name: 'super' })
  superField: number;

  @Column({ type: 'int', unsigned: true, nullable: true, name: 'cedula_identidad' })
  cedulaIdentidad: number;

  @Column({ type: 'varchar', length: 3, nullable: true })
  expedido: string;

  @Column({ type: 'varchar', length: 20, default: 'azul', nullable: true })
  theme: string;

  @Column({ type: 'int', nullable: true })
  departamento: number;

  @Column({ type: 'int', nullable: true })
  psw: number;

  @Column({ type: 'datetime', nullable: true, name: 'fecha_update' })
  fechaUpdate: Date;

  @Column({ type: 'int', default: 0, nullable: true, name: 'nivel_especial' })
  nivelEspecial: number;
}
