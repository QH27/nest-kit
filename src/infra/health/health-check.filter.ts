import { type ArgumentsHost, Catch, type ExceptionFilter, ServiceUnavailableException } from '@nestjs/common';
import type { Response } from 'express';

// /health và /ready nằm ngoài /api/v1 nên không theo contract lỗi. Terminus ném 503 khi check lỗi hoặc app đang tắt:
// giữ nguyên status và body của terminus cho load balancer. Filter của controller chạy trước filter toàn cục.
@Catch(ServiceUnavailableException)
export class HealthCheckExceptionFilter implements ExceptionFilter {
  catch(exception: ServiceUnavailableException, host: ArgumentsHost): void {
    host.switchToHttp().getResponse<Response>().status(exception.getStatus()).json(exception.getResponse());
  }
}
