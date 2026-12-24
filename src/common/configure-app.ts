import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { requestIdMiddleware } from './request-id.middleware.js';
import { setupSwagger } from './swagger.js';

// Cấu hình dùng chung cho main.ts và e2e: testing module không chạy main.ts.
// Filter lỗi và pipe validate đăng ký bằng APP_FILTER, APP_PIPE trong app.module.ts.
export function configureApp(app: INestApplication): void {
  // Middleware đầu tiên của Express: chạy trước body parser mà Nest gắn lúc init().
  app.use(requestIdMiddleware);
  app.setGlobalPrefix('api/v1', { exclude: ['health', 'ready'] });
  if (app.get<ConfigService<Env, true>>(ConfigService).get('NODE_ENV', { infer: true }) !== 'production') {
    setupSwagger(app);
  }
}
