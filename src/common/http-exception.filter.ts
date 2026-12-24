import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { currentRequestId } from './request-context.js';
import { ValidationFailedException } from './validation.js';

export const errorCodes = [
  'validation_failed',
  'missing_credentials',
  'invalid_token',
  'invalid_credentials',
  'refresh_token_invalid',
  'refresh_token_expired',
  'refresh_token_reused',
  'forbidden',
  'not_found',
  'conflict',
  'rate_limited',
  'internal_error',
] as const;
export type ErrorCode = (typeof errorCodes)[number];

// Body lỗi theo docs/API_CONTRACT.md. Dùng cho filter và cho mô tả lỗi trong Swagger.
export const errorResponseSchema = z.object({
  statusCode: z.int(),
  errorCode: z.enum(errorCodes),
  message: z.string(),
  fieldErrors: z.array(z.object({ field: z.string(), message: z.string() })).optional(),
  requestId: z.string(),
});
export type ErrorResponse = z.infer<typeof errorResponseSchema>;

// Bảng lỗi của contract. Status có một errorCode thì nơi ném lỗi không cần đặt errorCode.
// 401 có nhiều errorCode: nơi ném lỗi phải đặt errorCode trong body của exception.
const errorCodesByStatus = new Map<number, readonly ErrorCode[]>([
  [400, ['validation_failed']],
  [
    401,
    [
      'missing_credentials',
      'invalid_token',
      'invalid_credentials',
      'refresh_token_invalid',
      'refresh_token_expired',
      'refresh_token_reused',
    ],
  ],
  [403, ['forbidden']],
  [404, ['not_found']],
  [409, ['conflict']],
  [429, ['rate_limited']],
]);

function contractErrorCode(exception: HttpException): ErrorCode | undefined {
  const codes = errorCodesByStatus.get(exception.getStatus());
  if (codes === undefined) {
    return undefined;
  }
  const response = exception.getResponse();
  const requested = typeof response === 'object' && 'errorCode' in response ? response.errorCode : undefined;
  if (requested === undefined && codes.length === 1) {
    return codes[0];
  }
  return codes.find((code) => code === requested);
}

// Filter toàn cục duy nhất (APP_FILTER). Đổi mọi lỗi sang body của contract, bảng ở docs/ARCHITECTURE.md mục 6.
// Ghi body bằng response.status().json(), nên header nơi ném lỗi đã đặt (WWW-Authenticate, Retry-After) vẫn còn.
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const body = this.toErrorResponse(exception);
    host.switchToHttp().getResponse<Response>().status(body.statusCode).json(body);
  }

  private toErrorResponse(exception: unknown): ErrorResponse {
    const requestId = currentRequestId();
    if (requestId === undefined) {
      throw new Error('Không có request ID: requestIdMiddleware phải chạy trước mọi route (configure-app.ts).', {
        cause: exception,
      });
    }
    if (exception instanceof HttpException) {
      const errorCode = contractErrorCode(exception);
      if (errorCode !== undefined) {
        return {
          statusCode: exception.getStatus(),
          errorCode,
          message: exception.message,
          ...(exception instanceof ValidationFailedException && { fieldErrors: exception.fieldErrors }),
          requestId,
        };
      }
    }
    // Lỗi lạ, hoặc status và errorCode không có trong contract: log đủ stack, client chỉ nhận câu chung.
    this.logger.error(exception);
    return { statusCode: 500, errorCode: 'internal_error', message: 'Lỗi máy chủ', requestId };
  }
}
