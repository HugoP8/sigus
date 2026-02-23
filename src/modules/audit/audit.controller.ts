import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Audit')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('audit')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get('logs')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Get audit logs' })
  findAll(@Query('page') page?: number, @Query('limit') limit?: number) {
    return this.auditService.findAll(page || 1, limit || 20);
  }

  @Get('logs/by-action')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Get audit logs by action' })
  findByAction(@Query('action') action: string) {
    return this.auditService.findByAction(action);
  }
}
