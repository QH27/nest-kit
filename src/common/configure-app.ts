import type { INestApplication } from '@nestjs/common';

// Cấu hình dùng chung cho main.ts và e2e: testing module không chạy main.ts.
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api/v1', { exclude: ['health', 'ready'] });
}
