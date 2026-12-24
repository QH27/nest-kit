import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TerminusModule } from '@nestjs/terminus';
import type { Env } from '../../config/env.schema.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { HealthController } from './health.controller.js';

@Module({
  imports: [
    PrismaModule,
    TerminusModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        // Production nhận SIGTERM: /health, /ready trả 503 trong 5 giây để load balancer ngừng gửi request, rồi mới đóng.
        // Dev và test đóng ngay, để start:dev khởi động lại nhanh.
        gracefulShutdownTimeoutMs: config.get('NODE_ENV', { infer: true }) === 'production' ? 5000 : 0,
      }),
    }),
  ],
  controllers: [HealthController],
})
export class HealthModule {}
