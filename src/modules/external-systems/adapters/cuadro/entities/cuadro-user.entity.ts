import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('users')
export class CuadroUser {
  @PrimaryGeneratedColumn({ type: 'int', unsigned: true })
  id: number;

  @Column({ type: 'varchar', length: 90, nullable: true })
  cargo: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  nombre: string;

  @Column({ name: 'cedula_identidad', type: 'int', unsigned: true, nullable: true })
  cedulaIdentidad: number;

  @Column({ type: 'int', default: 0 })
  superior: number;

  @Column({ name: 'id_oficina', type: 'int', default: 0 })
  idOficina: number;

  @Column({ type: 'tinyint', nullable: true, default: 1 })
  dependencia: number;

  @Column({ type: 'varchar', length: 32 })
  username: string;

  @Column({ type: 'varchar', length: 64 })
  password: string;

  @Column({ name: 'last_login', type: 'int', unsigned: true, nullable: true })
  lastLogin: number;

  @Column({ type: 'varchar', length: 30, nullable: true })
  mosca: string;

  @Column({ type: 'varchar', length: 127, nullable: true })
  email: string;

  @Column({ type: 'int', unsigned: true, default: 0 })
  logins: number;

  @Column({ name: 'fecha_creacion', type: 'int', nullable: true })
  fechaCreacion: number;

  @Column({ type: 'tinyint', nullable: true, default: 1 })
  habilitado: number;

  @Column({ type: 'int', nullable: true, default: 2 })
  nivel: number;

  @Column({ type: 'varchar', length: 10, nullable: true, default: 'hombre' })
  genero: string;

  @Column({ type: 'int', nullable: true, default: 0 })
  prioridad: number;

  @Column({ name: 'id_entidad', type: 'int', nullable: true, default: 10 })
  idEntidad: number;

  @Column({ name: 'super', type: 'int', nullable: true, default: 0 })
  superField: number;

  @Column({ type: 'varchar', length: 3, nullable: true })
  expedido: string;

  @Column({ type: 'varchar', length: 20, nullable: true, default: 'azul' })
  theme: string;

  @Column({ name: 'departamento', type: 'int', nullable: true })
  departamento: number;

  @Column({ name: 'tablero_access', type: 'int', default: 0 })
  tableroAccess: number;

  @Column({ name: 'tablero_rol', type: 'int', default: 2 })
  tableroRol: number;
}
