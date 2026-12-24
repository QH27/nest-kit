import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

// Swagger UI ở /docs, JSON ở /docs-json, ngoài prefix /api/v1. configure-app.ts chỉ gọi khi NODE_ENV khác production.
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder().setTitle('nest-kit API').setVersion('1').addBearerAuth().build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config));
}
