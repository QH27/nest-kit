import { Controller, Get, UseFilters } from '@nestjs/common';
import { HealthCheck, HealthCheckService, PrismaHealthIndicator } from '@nestjs/terminus';
import { PrismaService } from '../prisma/prisma.service.js';
import { HealthCheckExceptionFilter } from './health-check.filter.js';

@Controller()
@UseFilters(HealthCheckExceptionFilter)
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly prismaHealth: PrismaHealthIndicator,
    private readonly prisma: PrismaService,
  ) {}

  // Liveness: tiến trình còn chạy. Không kiểm database hay Redis, việc đó thuộc /ready.
  @Get('health')
  @HealthCheck()
  check() {
    return this.health.check([]);
  }

  // Readiness: nhận request được chưa. Database không trả lời trong 1 giây thì 503.
  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([() => this.prismaHealth.pingCheck('database', this.prisma)]);
  }
}
