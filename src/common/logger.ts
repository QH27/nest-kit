import { ConsoleLogger } from '@nestjs/common';
import { currentRequestId } from './request-context.js';

// ConsoleLogger in JSON. Dòng log ghi trong một request có thêm requestId.
export class AppLogger extends ConsoleLogger {
  protected override getJsonLogObject(message: unknown, options: Parameters<ConsoleLogger['getJsonLogObject']>[1]) {
    const logObject = super.getJsonLogObject(message, options);
    const requestId = currentRequestId();
    if (requestId !== undefined) {
      logObject.requestId = requestId;
    }
    return logObject;
  }
}

// redact chỉ che field trong object, không che chuỗi message: không nối token hay mật khẩu vào message.
export function createAppLogger(): AppLogger {
  return new AppLogger({ json: true, redact: ['password', 'authorization', 'accessToken', 'refreshToken'] });
}
