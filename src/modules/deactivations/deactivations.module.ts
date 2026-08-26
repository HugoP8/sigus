import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeactivationsController } from './deactivations.controller';
import { DeactivationsService } from './deactivations.service';
import { UserDeactivation } from './entities/user-deactivation.entity';
import { ExternalSystemsModule } from '../external-systems/external-systems.module';

@Module({
  imports: [TypeOrmModule.forFeature([UserDeactivation]), ExternalSystemsModule],
  controllers: [DeactivationsController],
  providers: [DeactivationsService],
})
export class DeactivationsModule {}
