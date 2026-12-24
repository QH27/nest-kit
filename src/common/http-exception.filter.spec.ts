import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host.js';
import { RefreshTokenError } from '@nestjs/authentication';
import { ThrottlerException } from '@nestjs/throttler';
import { HttpExceptionFilter } from './http-exception.filter.js';
import { requestContext } from './request-context.js';
import { ValidationFailedException } from './validation.js';

// headers: header của response, tên viết thường như Node. Test đặt trước header mà nơi ném lỗi đã đặt.
function catchInRequest(exception: unknown, headers = new Map<string, string>()) {
  const response = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
    getHeader: (name: string) => headers.get(name.toLowerCase()),
    getHeaderNames: () => [...headers.keys()],
    setHeader: (name: string, value: string) => headers.set(name.toLowerCase(), value),
  };
  requestContext.run({ requestId: 'req-1' }, () => {
    new HttpExceptionFilter().catch(exception, new ExecutionContextHost([{}, response]));
  });
  expect(response.status).toHaveBeenCalledOnce();
  return { status: response.status.mock.calls[0]?.[0], body: response.json.mock.calls[0]?.[0] };
}

describe('HttpExceptionFilter', () => {
  let loggedError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    loggedError = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lỗi validate trả 400 validation_failed kèm fieldErrors', () => {
    const fieldErrors = [{ field: 'email', message: 'Email không đúng định dạng' }];

    expect(catchInRequest(new ValidationFailedException(fieldErrors))).toEqual({
      status: 400,
      body: { statusCode: 400, errorCode: 'validation_failed', message: 'Dữ liệu không hợp lệ', fieldErrors, requestId: 'req-1' },
    });
  });

  it('400 khác (body JSON hỏng) không có fieldErrors', () => {
    const { body } = catchInRequest(new BadRequestException('Unexpected end of JSON input'));

    expect(body).toEqual({
      statusCode: 400,
      errorCode: 'validation_failed',
      message: 'Unexpected end of JSON input',
      requestId: 'req-1',
    });
  });

  it.each([
    [new ForbiddenException(), 403, 'forbidden'],
    [new NotFoundException('Không tìm thấy sản phẩm'), 404, 'not_found'],
    [new ConflictException(), 409, 'conflict'],
    [new HttpException('Too Many Requests', 429), 429, 'rate_limited'],
  ])('%s trả %i %s', (exception, status, errorCode) => {
    const result = catchInRequest(exception);

    expect(result).toEqual({
      status,
      body: { statusCode: status, errorCode, message: exception.message, requestId: 'req-1' },
    });
    expect(loggedError).not.toHaveBeenCalled();
  });

  it('401 lấy errorCode do nơi ném lỗi đặt', () => {
    const exception = new UnauthorizedException({ errorCode: 'invalid_credentials', message: 'Sai email hoặc mật khẩu' });

    expect(catchInRequest(exception).body).toEqual({
      statusCode: 401,
      errorCode: 'invalid_credentials',
      message: 'Sai email hoặc mật khẩu',
      requestId: 'req-1',
    });
  });

  it.each(['invalid', 'expired', 'reused'] as const)(
    'RefreshTokenError reason %s (interceptor của gói đổi thành 401, lỗi gốc ở cause) trả refresh_token_%s',
    (reason) => {
      const exception = new UnauthorizedException(`Refresh token ${reason}`, { cause: new RefreshTokenError(reason) });

      expect(catchInRequest(exception).body).toEqual({
        statusCode: 401,
        errorCode: `refresh_token_${reason}`,
        message: `Refresh token ${reason}`,
        requestId: 'req-1',
      });
    },
  );

  it('429 của throttler có tên (chỉ có Retry-After-account) được thêm header Retry-After cùng giá trị', () => {
    const headers = new Map([['retry-after-account', '900']]);

    catchInRequest(new ThrottlerException(), headers);

    expect(headers.get('retry-after')).toBe('900');
  });

  it('429 đã có Retry-After thì giữ nguyên', () => {
    const headers = new Map([
      ['retry-after', '60'],
      ['retry-after-account', '900'],
    ]);

    catchInRequest(new ThrottlerException(), headers);

    expect(headers.get('retry-after')).toBe('60');
  });

  it.each([
    ['401 không có errorCode', new UnauthorizedException()],
    ['errorCode không thuộc status đó', new NotFoundException({ errorCode: 'conflict', message: 'x' })],
    ['status ngoài contract', new ServiceUnavailableException()],
    ['lỗi không phải HttpException', new Error('connect ECONNREFUSED 127.0.0.1:5434')],
  ])('%s: trả 500 internal_error với câu chung và log lỗi gốc', (_name, exception) => {
    expect(catchInRequest(exception)).toEqual({
      status: 500,
      body: { statusCode: 500, errorCode: 'internal_error', message: 'Lỗi máy chủ', requestId: 'req-1' },
    });
    expect(loggedError).toHaveBeenCalledWith(exception);
  });

  it('chạy ngoài request thì báo lỗi, không trả body thiếu requestId', () => {
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    expect(() => new HttpExceptionFilter().catch(new NotFoundException(), new ExecutionContextHost([{}, response]))).toThrow(
      /requestIdMiddleware/,
    );
    expect(response.json).not.toHaveBeenCalled();
  });
});
