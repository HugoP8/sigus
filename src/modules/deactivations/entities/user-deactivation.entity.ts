import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

export enum DeactivationAction {
  BAJA = 'BAJA',
  REACTIVACION = 'REACTIVACION',
}

// Historial de bajas/reactivaciones (SIGUS + sistemas externos). El estado
// "vivo" sigue en users_sigus.is_active / <sistema>.habilitado — esta tabla
// es solo el registro append-only de quien, cuando y por que.
@Entity('user_deactivations')
export class UserDeactivation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // 'SIGUS' | 'SIPAGO' | 'SIMCO' | 'SIGEPRO' | 'CUADRO' | 'SIGEBO'
  @Column({ type: 'varchar', length: 20 })
  sistema: string;

  @Column({ type: 'uuid', nullable: true, name: 'system_id' })
  systemId: string | null;

  @Column({ type: 'uuid', nullable: true, name: 'usuario_local_id' })
  usuarioLocalId: string | null;

  @Column({ type: 'int', nullable: true, name: 'external_user_id' })
  externalUserId: number | null;

  @Column({ type: 'varchar', length: 20, nullable: true, name: 'cedula_identidad' })
  cedulaIdentidad: string | null;

  @Column({ type: 'enum', enum: DeactivationAction })
  accion: DeactivationAction;

  @Column({ type: 'text' })
  motivo: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'realizado_por' })
  realizadoPor: User;

  @Column({ type: 'uuid', name: 'realizado_por' })
  realizadoPorId: string;

  @Column({ type: 'uuid', nullable: true, name: 'operacion_grupo_id' })
  operacionGrupoId: string | null;

  @Column({ type: 'boolean', default: true })
  exito: boolean;

  @Column({ type: 'text', nullable: true, name: 'error_message' })
  errorMessage: string | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any> | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
