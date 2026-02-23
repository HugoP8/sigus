import {
  Controller,
  Post,
  Get,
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
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Create a user in external system' })
  createUser(
    @Param('systemId') systemId: string,
    @Body() data: any,
    @CurrentUser() user: any,
  ) {
    return this.externalSystemsService.createUser(systemId, data, user.id);
  }
}
