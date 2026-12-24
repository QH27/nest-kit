import type { INestApplication } from '@nestjs/common';
import { ApiResponse, DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { type ErrorCode, errorResponseSchema } from './http-exception.filter.js';

// Swagger UI ở /docs, JSON ở /docs-json, ngoài prefix /api/v1. configure-app.ts chỉ gọi khi NODE_ENV khác production.
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder().setTitle('nest-kit API').setVersion('1').addBearerAuth().build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config));
}

// Một response lỗi trong Swagger: body lỗi của contract, mô tả liệt kê các errorCode route đó có thể trả.
export function ApiErrorResponse(status: number, ...errorCodes: [ErrorCode, ...ErrorCode[]]) {
  return ApiResponse({ status, description: `errorCode: ${errorCodes.join(', ')}`, standardSchema: errorResponseSchema });
}
