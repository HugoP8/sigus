import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Get dashboard statistics' })
  getStats() {
    return this.dashboardService.getStats();
  }

  @Get('created-by-system')
  @ApiOperation({ summary: 'Get users created grouped by system' })
  getCreatedBySystem() {
    return this.dashboardService.getCreatedBySystem();
  }

  @Get('created-by-day')
  @ApiOperation({ summary: 'Get users created grouped by day' })
  getCreatedByDay(@Query('days') days?: number) {
    return this.dashboardService.getCreatedByDay(days || 30);
  }

  @Get('recent-activity')
  @ApiOperation({ summary: 'Get recent activity' })
  getRecentActivity(@Query('limit') limit?: number) {
    return this.dashboardService.getRecentActivity(limit ? Number(limit) : undefined);
  }
}
