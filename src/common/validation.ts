import { BadRequestException, StandardSchemaValidationPipe } from '@nestjs/common';

export interface FieldError {
  field: string;
  message: string;
}

// 400 validation_failed kèm fieldErrors. Exception mặc định của pipe chỉ giữ chuỗi "path: message", không giữ issue.
export class ValidationFailedException extends BadRequestException {
  constructor(readonly fieldErrors: FieldError[]) {
    super('Dữ liệu không hợp lệ');
  }
}

// Pipe toàn cục, đăng ký bằng APP_PIPE trong app.module.ts.
// field là đường dẫn nối bằng dấu chấm (items.0.name), chuỗi rỗng khi lỗi nằm ở gốc giá trị.
export const validationPipe = new StandardSchemaValidationPipe({
  exceptionFactory: (issues) =>
    new ValidationFailedException(
      issues.map((issue) => ({
        field: (issue.path ?? []).map((segment) => String(typeof segment === 'object' ? segment.key : segment)).join('.'),
        message: issue.message,
      })),
    ),
});
