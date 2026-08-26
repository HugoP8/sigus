import {
  Controller,
  Post,
  Get,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ExternalSystemsService } from './external-systems.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('External Systems')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('external-systems')
export class ExternalSystemsController {
  constructor(private readonly externalSystemsService: ExternalSystemsService) {}

  @Get(':systemId/form-options')
  @ApiOperation({ summary: 'Get form options (combos) for a system' })
  getFormOptions(@Param('systemId') systemId: string) {
    return this.externalSystemsService.getFormOptions(systemId);
  }

  @Get(':systemId/check-duplicate')
  @ApiOperation({ summary: 'Check if user exists in external system' })
  checkDuplicate(
    @Param('systemId') systemId: string,
    @Query('ci') ci: string,
    @Query('username') username: string,
    @Query('email') email?: string,
  ) {
    return this.externalSystemsService.checkDuplicate(systemId, ci, username, email);
  }

  @Post(':systemId/create-user')
  @Roles('ADMIN', 'OPERADOR')
  @ApiOperation({ summary: 'Create a user in external system' })
  createUser(
    @Param('systemId') systemId: string,
    @Body() data: any,
    @CurrentUser() user: any,
  ) {
    return this.externalSystemsService.createUser(systemId, data, user.id);
  }

  @Get('search-all')
  @Roles('ADMIN', 'OPERADOR')
  @ApiOperation({ summary: 'Search a person by CI across all active external systems' })
  searchAll(@Query('ci') ci: string) {
    return this.externalSystemsService.searchUserInAllSystems(ci);
  }

  @Get(':systemId/search-user')
  @Roles('ADMIN', 'OPERADOR')
  @ApiOperation({ summary: 'Search user in external system by username or CI' })
  searchUser(
    @Param('systemId') systemId: string,
    @Query('q') query: string,
  ) {
    return this.externalSystemsService.searchUser(systemId, query);
  }

  @Post(':systemId/reset-password')
  @Roles('ADMIN', 'OPERADOR')
  @ApiOperation({ summary: 'Reset password of a user in external system' })
  resetPassword(
    @Param('systemId') systemId: string,
    @Body('userId') userId: number,
    @CurrentUser() user: any,
  ) {
    return this.externalSystemsService.resetExternalPassword(systemId, userId, user.id);
  }

  @Patch(':systemId/update-user')
  @Roles('ADMIN', 'OPERADOR')
  @ApiOperation({ summary: 'Update cargo, nivel, departamento and/or habilitado of a user in external system' })
  updateUser(
    @Param('systemId') systemId: string,
    @Body('userId') userId: number,
    @Body('cargo') cargo: string | undefined,
    @Body('habilitado') habilitado: number | undefined,
    @Body('nivel') nivel: number | undefined,
    @Body('idDepartamento') idDepartamento: number | string | undefined,
    @CurrentUser() user: any,
  ) {
    return this.externalSystemsService.updateExternalUser(systemId, userId, { cargo, habilitado, nivel, idDepartamento }, user.id);
  }
}
