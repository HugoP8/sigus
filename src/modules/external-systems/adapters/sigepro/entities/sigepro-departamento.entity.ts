import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('departamentos')
export class SigeproDepartamento {
  @PrimaryColumn({ type: 'char', name: 'id_dep' })
  idDep: string;

  @Column({ type: 'varchar', length: 255 })
  depto: string;
}
