import { Test } from '@nestjs/testing';
import { HealthCheckService } from '@nestjs/terminus';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  it('liveness không chạy health indicator nào', async () => {
    const health = {
      check: vi.fn().mockResolvedValue({ status: 'ok', info: {}, error: {}, details: {} }),
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: HealthCheckService, useValue: health }],
    }).compile();

    await moduleRef.get(HealthController).check();

    expect(health.check).toHaveBeenCalledWith([]);
  });
});
