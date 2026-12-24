import { Test } from '@nestjs/testing';
import { HealthCheckService, PrismaHealthIndicator } from '@nestjs/terminus';
import { PrismaService } from '../prisma/prisma.service.js';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  const health = { check: vi.fn().mockResolvedValue({ status: 'ok', info: {}, error: {}, details: {} }) };
  const prismaHealth = { pingCheck: vi.fn() };
  const prisma = {};
  let controller: HealthController;

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: HealthCheckService, useValue: health },
        { provide: PrismaHealthIndicator, useValue: prismaHealth },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    controller = moduleRef.get(HealthController);
  });

  it('liveness không chạy health indicator nào', async () => {
    await controller.check();

    expect(health.check).toHaveBeenCalledWith([]);
  });

  it('readiness ping database bằng PrismaService', async () => {
    await controller.ready();

    const [indicators] = health.check.mock.calls[0] ?? [];
    expect(indicators).toHaveLength(1);
    indicators[0]();
    expect(prismaHealth.pingCheck).toHaveBeenCalledWith('database', prisma);
  });
});
