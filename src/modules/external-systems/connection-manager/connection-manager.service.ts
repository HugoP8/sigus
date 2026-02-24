import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { DataSource, DataSourceOptions } from 'typeorm';
import { SystemsService } from '../../systems/systems.service';

// Solo entidades de User y RoleUser (las sub-tablas se consultan con raw SQL)
import { SipagoUser } from '../adapters/sipago/entities/sipago-user.entity';
import { SipagoRoleUser } from '../adapters/sipago/entities/sipago-role-user.entity';
import { SimcoUser } from '../adapters/simco/entities/simco-user.entity';
import { SimcoRoleUser } from '../adapters/simco/entities/simco-role-user.entity';
import { SigeproUser } from '../adapters/sigepro/entities/sigepro-user.entity';
import { SigeproRoleUser } from '../adapters/sigepro/entities/sigepro-role-user.entity';
import { CuadroUser } from '../adapters/cuadro/entities/cuadro-user.entity';
import { CuadroRoleUser } from '../adapters/cuadro/entities/cuadro-role-user.entity';
import { SigeboUser } from '../adapters/sigebo/entities/sigebo-user.entity';
import { SigeboRoleUser } from '../adapters/sigebo/entities/sigebo-role-user.entity';

@Injectable()
export class ConnectionManagerService implements OnModuleDestroy {
  private readonly logger = new Logger(ConnectionManagerService.name);
  private readonly connections = new Map<string, DataSource>();

  constructor(private readonly systemsService: SystemsService) {}

  async getConnection(systemId: string): Promise<DataSource> {
    const cached = this.connections.get(systemId);
    if (cached) {
      if (cached.isInitialized) return cached;
      this.connections.delete(systemId);
    }

    const system = await this.systemsService.findOne(systemId);
    const password = this.systemsService.getDecryptedPassword(system);

    const entities = this.getEntitiesForAdapter(system.adaptadorAsociado);

    const options: DataSourceOptions = {
      type: system.tipoMotor as any,
      host: system.host,
      port: system.puerto,
      username: system.usuario,
      password,
      database: system.baseDatos,
      entities,
      synchronize: false,
      logging: false,
    };

    const dataSource = new DataSource(options);
    await dataSource.initialize();
    this.connections.set(systemId, dataSource);
    this.logger.log(`Connection established for system: ${system.nombre} (${systemId})`);

    return dataSource;
  }

  private getEntitiesForAdapter(adapter: string): Function[] {
    switch (adapter) {
      case 'sipago':
        return [SipagoUser, SipagoRoleUser];
      case 'simco':
        return [SimcoUser, SimcoRoleUser];
      case 'sigepro':
        return [SigeproUser, SigeproRoleUser];
      case 'cuadro':
        return [CuadroUser, CuadroRoleUser];
      case 'sigebo':
        return [SigeboUser, SigeboRoleUser];
      default:
        return [];
    }
  }

  async destroyConnection(systemId: string): Promise<void> {
    const ds = this.connections.get(systemId);
    if (ds?.isInitialized) {
      await ds.destroy();
      this.connections.delete(systemId);
      this.logger.log(`Connection destroyed for system: ${systemId}`);
    }
  }

  async onModuleDestroy() {
    for (const [id, ds] of this.connections.entries()) {
      if (ds.isInitialized) {
        await ds.destroy();
        this.logger.log(`Connection destroyed on shutdown: ${id}`);
      }
    }
    this.connections.clear();
  }
}
