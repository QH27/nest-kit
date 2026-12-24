import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import type { Env } from '../../config/env.schema.js';
import { type Prisma, PrismaClient } from '../../generated/prisma/client.js';

// Khai log 'query' dạng event trong kiểu options thì $on('query') mới có type:
// test đếm số câu query, dev in SQL khi PRISMA_LOG_QUERIES=true.
type PrismaServiceOptions = Omit<Prisma.PrismaClientOptionsWithAdapter, 'log'> & {
  log: [{ emit: 'event'; level: 'query' }];
};

@Injectable()
export class PrismaService extends PrismaClient<PrismaServiceOptions> implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(config: ConfigService<Env, true>) {
    super({
      adapter: new PrismaPg({ connectionString: config.get('DATABASE_URL', { infer: true }) }),
      log: [{ emit: 'event', level: 'query' }],
    });
    if (config.get('PRISMA_LOG_QUERIES', { infer: true })) {
      // Chỉ in câu SQL và thời gian chạy. params có thể chứa email, hash mật khẩu: không bao giờ in.
      this.$on('query', (event) => this.logger.debug(event.query, { durationMs: event.duration }));
    }
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
