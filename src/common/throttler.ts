import type { ExecutionContext } from '@nestjs/common';
import { minutes, normalizeIp, type ThrottlerModuleOptions } from '@nestjs/throttler';
import type { Request } from 'express';

// Email trong body, chuẩn hóa như lúc lưu; chuỗi rỗng khi body không có email dạng chuỗi.
// Guard chạy trước pipe validate, nên body ở đây chưa được kiểm.
export function accountEmail(req: Pick<Request, 'body'>): string {
  const body: unknown = req.body;
  if (typeof body !== 'object' || body === null || !('email' in body) || typeof body.email !== 'string') {
    return '';
  }
  return body.email.trim().normalize('NFC').toLowerCase();
}

function httpRequest(context: ExecutionContext): Request {
  return context.switchToHttp().getRequest<Request>();
}

function clientIp(req: Request): string {
  if (req.ip === undefined) {
    throw new Error('Express không đọc được địa chỉ IP của request');
  }
  return normalizeIp(req.ip);
}

// Rate limit theo phần "Rate-limit sign-in" trong tài liệu auth của Nest, đếm trong bộ nhớ (Redis ở giai đoạn 4):
// - default: theo IP, mọi route. Route đăng nhập, đăng ký đặt giới hạn riêng bằng @Throttle().
// - account: theo email cộng IP, chỉ khi body có email. Đoán mật khẩu của một tài khoản từ một IP bị chặn sớm.
// ThrottlerGuard đăng ký ở AppModule nên chạy trước guard của @nestjs/authentication: token đoán bừa cũng bị đếm.
export const throttlerOptions: ThrottlerModuleOptions = {
  throttlers: [
    { name: 'default', ttl: minutes(1), limit: 100 },
    {
      name: 'account',
      ttl: minutes(15),
      limit: 5,
      skipIf: (context) => accountEmail(httpRequest(context)) === '',
      getTracker: (_req, context) => `${accountEmail(httpRequest(context))}|${clientIp(httpRequest(context))}`,
    },
  ],
};
