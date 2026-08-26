import { randomUUID } from 'crypto';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ExternalSystemsService } from '../external-systems/external-systems.service';
import { DeactivationAction, UserDeactivation } from './entities/user-deactivation.entity';
import { ExecuteDeactivationDto } from './dto/execute-deactivation.dto';

export interface DeactivationResultado {
  systemId: string;
  sistema: string;
  exito: boolean;
  mensaje: string;
}

@Injectable()
export class DeactivationsService {
  private readonly logger = new Logger(DeactivationsService.name);

  constructor(
    @InjectRepository(UserDeactivation)
    private readonly deactivationRepository: Repository<UserDeactivation>,
    private readonly externalSystemsService: ExternalSystemsService,
  ) {}

  async execute(dto: ExecuteDeactivationDto, actorId: string): Promise<{ operacionGrupoId: string; resultados: DeactivationResultado[] }> {
    const operacionGrupoId = randomUUID();
    const habilitado = dto.accion === DeactivationAction.BAJA ? 0 : 1;
    const resultados: DeactivationResultado[] = [];

    for (const sistema of dto.sistemas) {
      try {
        const res = await this.externalSystemsService.updateExternalUser(
          sistema.systemId,
          sistema.externalUserId,
          { habilitado },
          actorId,
        );

        await this.saveEntry(dto, sistema, operacionGrupoId, actorId, true, null);
        resultados.push({ systemId: sistema.systemId, sistema: sistema.sistema, exito: true, mensaje: res.message });
      } catch (error) {
        const mensaje = error?.message || 'Error desconocido';
        this.logger.error(`Fallo la ${dto.accion} en ${sistema.sistema} (userId=${sistema.externalUserId}): ${mensaje}`);

        await this.saveEntry(dto, sistema, operacionGrupoId, actorId, false, mensaje);
        resultados.push({ systemId: sistema.systemId, sistema: sistema.sistema, exito: false, mensaje });
      }
    }

    this.logger.log(
      `${dto.accion} multi-sistema ejecutada (grupo=${operacionGrupoId}, ci=${dto.cedulaIdentidad}, sistemas=${dto.sistemas.length}, por=${actorId})`,
    );

    return { operacionGrupoId, resultados };
  }

  async history(cedulaIdentidad?: string, usuarioLocalId?: string): Promise<UserDeactivation[]> {
    if ((!cedulaIdentidad || !cedulaIdentidad.trim()) && (!usuarioLocalId || !usuarioLocalId.trim())) {
      throw new BadRequestException('Debe indicar cedulaIdentidad o usuarioLocalId');
    }
    return this.deactivationRepository.find({
      where: usuarioLocalId ? { usuarioLocalId: usuarioLocalId.trim() } : { cedulaIdentidad: cedulaIdentidad!.trim() },
      relations: ['realizadoPor'],
      order: { createdAt: 'DESC' },
    });
  }

  private async saveEntry(
    dto: ExecuteDeactivationDto,
    sistema: ExecuteDeactivationDto['sistemas'][number],
    operacionGrupoId: string,
    actorId: string,
    exito: boolean,
    errorMessage: string | null,
  ): Promise<void> {
    const entry = this.deactivationRepository.create({
      sistema: sistema.sistema,
      systemId: sistema.systemId,
      externalUserId: sistema.externalUserId,
      cedulaIdentidad: dto.cedulaIdentidad,
      accion: dto.accion,
      motivo: dto.motivo,
      realizadoPorId: actorId,
      operacionGrupoId,
      exito,
      errorMessage,
    });
    await this.deactivationRepository.save(entry);
  }
}
