import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('departamentos')
export class SipagoDepartamento {
  @PrimaryColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  departamento: string;
}
