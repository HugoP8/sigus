import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { DeactivationsService } from './deactivations.service';
import { ExecuteDeactivationDto } from './dto/execute-deactivation.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Deactivations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('deactivations')
export class DeactivationsController {
  constructor(private readonly deactivationsService: DeactivationsService) {}

  @Post()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Ejecutar baja o reactivacion de una persona en uno o varios sistemas externos' })
  execute(@Body() dto: ExecuteDeactivationDto, @CurrentUser() user: any) {
    return this.deactivationsService.execute(dto, user.id);
  }

  @Get()
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Historial de bajas/reactivaciones por cedula de identidad (sistemas externos) o por usuarioLocalId (SIGUS)' })
  history(
    @Query('cedulaIdentidad') cedulaIdentidad?: string,
    @Query('usuarioLocalId') usuarioLocalId?: string,
  ) {
    return this.deactivationsService.history(cedulaIdentidad, usuarioLocalId);
  }
}
