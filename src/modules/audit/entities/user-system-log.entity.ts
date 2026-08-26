import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { System } from '../../systems/entities/system.entity';
import { User } from '../../users/entities/user.entity';

export enum UserSystemLogStatus {
  SUCCESS = 'success',
  FAILED = 'failed',
  ROLLBACK = 'rollback',
  PASSWORD_RESET = 'password_reset',
}

@Entity('user_system_logs')
export class UserSystemLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => System)
  @JoinColumn({ name: 'system_id' })
  system: System;

  @Column({ type: 'uuid', name: 'system_id' })
  systemId: string;

  @Column({ type: 'varchar', length: 20, name: 'cedula_identidad' })
  cedulaIdentidad: string;

  @Column({ type: 'varchar', length: 100, nullable: true, name: 'username_created' })
  usernameCreated: string;

  @Column({ type: 'varchar', length: 255, nullable: true, name: 'full_name' })
  fullName: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by' })
  createdBy: User;

  @Column({ type: 'uuid', name: 'created_by' })
  createdById: string;

  @Column({ type: 'int', nullable: true, name: 'external_user_id' })
  externalUserId: number;

  @Column({ type: 'enum', enum: UserSystemLogStatus })
  status: UserSystemLogStatus;

  @Column({ type: 'text', nullable: true, name: 'error_message' })
  errorMessage: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
