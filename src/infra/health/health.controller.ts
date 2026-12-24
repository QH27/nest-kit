import { Controller, Get, UseFilters } from '@nestjs/common';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';
import { HealthCheckExceptionFilter } from './health-check.filter.js';

@Controller()
@UseFilters(HealthCheckExceptionFilter)
export class HealthController {
  constructor(private readonly health: HealthCheckService) {}

  // Liveness: tiến trình còn chạy. Không kiểm database hay Redis, việc đó thuộc /ready.
  @Get('health')
  @HealthCheck()
  check() {
    return this.health.check([]);
  }
}
