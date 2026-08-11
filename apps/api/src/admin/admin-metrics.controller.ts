import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AdminMetricsService } from './admin-metrics.service';

@ApiTags('admin-metrics')
@ApiBearerAuth()
@Controller('admin/metrics')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminMetricsController {
  constructor(private readonly metrics: AdminMetricsService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'SaaS admin KPI dashboard metrics' })
  @ApiOkResponse({ description: 'Dashboard metrics payload' })
  getDashboard() {
    return this.metrics.getDashboardMetrics();
  }
}
