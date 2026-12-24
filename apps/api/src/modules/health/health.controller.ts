import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthService, type HealthStatus } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Check API and database health status' })
  @ApiOkResponse({ description: 'Returns current service and database connectivity status' })
  getHealth(): Promise<HealthStatus> {
    return this.healthService.getHealth();
  }
}
