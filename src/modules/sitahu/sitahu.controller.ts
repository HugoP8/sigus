import { Controller, Post, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SitahuService } from './sitahu.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@ApiTags('SITAHU')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('sitahu')
export class SitahuController {
  constructor(private readonly sitahuService: SitahuService) {}

  @Post('verify/:ci')
  @ApiOperation({ summary: 'Verify person by CI in SITAHU' })
  verify(@Param('ci') ci: string) {
    return this.sitahuService.verifyPerson(ci);
  }
}
