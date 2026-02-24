import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExternalSystemsController } from './external-systems.controller';
import { ExternalSystemsService } from './external-systems.service';
import { ConnectionManagerService } from './connection-manager/connection-manager.service';
import { AdapterRegistryService } from './adapters/adapter-registry.service';
import { SipagoAdapter } from './adapters/sipago/sipago.adapter';
import { SimcoAdapter } from './adapters/simco/simco.adapter';
import { SigeproAdapter } from './adapters/sigepro/sigepro.adapter';
import { CuadroAdapter } from './adapters/cuadro/cuadro.adapter';
import { SigeboAdapter } from './adapters/sigebo/sigebo.adapter';
import { SystemsModule } from '../systems/systems.module';
import { UserSystemLog } from '../audit/entities/user-system-log.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserSystemLog]),
    SystemsModule,
  ],
  controllers: [ExternalSystemsController],
  providers: [
    ExternalSystemsService,
    ConnectionManagerService,
    AdapterRegistryService,
    SipagoAdapter,
    SimcoAdapter,
    SigeproAdapter,
    CuadroAdapter,
    SigeboAdapter,
  ],
  exports: [ExternalSystemsService],
})
export class ExternalSystemsModule {}
