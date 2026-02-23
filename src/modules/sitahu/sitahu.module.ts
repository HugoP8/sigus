import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { SitahuController } from './sitahu.controller';
import { SitahuService } from './sitahu.service';

@Module({
  imports: [HttpModule],
  controllers: [SitahuController],
  providers: [SitahuService],
  exports: [SitahuService],
})
export class SitahuModule {}
