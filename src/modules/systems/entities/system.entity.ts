import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum TipoMotor {
  MYSQL = 'mysql',
  POSTGRES = 'postgres',
}

@Entity('systems')
export class System {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  nombre: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  descripcion: string;

  @Column({ type: 'enum', enum: TipoMotor, name: 'tipo_motor' })
  tipoMotor: TipoMotor;

  @Column({ type: 'varchar', length: 255 })
  host: string;

  @Column({ type: 'int' })
  puerto: number;

  @Column({ type: 'varchar', length: 100, name: 'base_datos' })
  baseDatos: string;

  @Column({ type: 'varchar', length: 100 })
  usuario: string;

  @Column({ type: 'varchar', length: 500, name: 'password_encrypted' })
  passwordEncrypted: string;

  @Column({ type: 'boolean', default: true })
  estado: boolean;

  @Column({ type: 'varchar', length: 100, name: 'adaptador_asociado' })
  adaptadorAsociado: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  icono: string;

  @Column({ type: 'varchar', length: 7, nullable: true })
  color: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
