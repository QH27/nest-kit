import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';

@Controller()
export class HealthController {
  constructor(private readonly health: HealthCheckService) {}

  // Liveness: tiến trình còn chạy. Không kiểm database hay Redis, việc đó thuộc /ready.
  @Get('health')
  @HealthCheck()
  check() {
    return this.health.check([]);
  }
}
