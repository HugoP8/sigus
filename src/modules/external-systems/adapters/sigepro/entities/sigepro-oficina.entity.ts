import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('oficinas')
export class SigeproOficina {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int', default: 0 })
  padre: number;

  @Column({ type: 'varchar', length: 255 })
  oficina: string;

  @Column({ type: 'varchar', length: 100 })
  sigla: string;

  @Column({ type: 'int', default: 0 })
  prioridad: number;

  @Column({ type: 'int', name: 'id_entidad' })
  idEntidad: number;

  @Column({ type: 'int', default: 0 })
  departamento: number;
}
