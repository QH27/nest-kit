import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';
import { configureApp } from './common/configure-app.js';
import { createAppLogger } from './common/logger.js';
import type { Env } from './config/env.schema.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: createAppLogger() });
  configureApp(app);
  // SIGTERM, SIGINT: terminus cho /health, /ready trả 503 trong gracefulShutdownTimeoutMs, rồi Nest đóng module.
  app.enableShutdownHooks();
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  await app.listen(config.get('PORT', { infer: true }));
}
await bootstrap();
