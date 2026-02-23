import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('niveles')
export class SimcoNivel {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 30 })
  nivel: string;

  @Column({ type: 'varchar', length: 255 })
  descripcion: string;
}
