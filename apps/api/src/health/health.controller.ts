import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthService, type HealthReport } from './health.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Liveness / readiness style health check' })
  @ApiOkResponse({ description: 'Service health report' })
  getHealth(): Promise<HealthReport> {
    return this.healthService.check();
  }
}
