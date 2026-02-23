import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('roles')
export class SigeproRole {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 32 })
  name: string;

  @Column({ type: 'varchar', length: 255 })
  description: string;
}
