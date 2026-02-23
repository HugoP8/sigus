import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { UserSystemLog } from '../audit/entities/user-system-log.entity';
import { System } from '../systems/entities/system.entity';
import { User } from '../users/entities/user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([UserSystemLog, System, User])],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
