import { createAppLogger } from './logger.js';
import { requestContext } from './request-context.js';

function logLines(write: () => void): unknown[] {
  const chunks: string[] = [];
  const stdout = vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
    chunks.push(String(chunk));
    return true;
  });
  try {
    write();
  } finally {
    stdout.mockRestore();
  }
  return chunks.map((chunk) => JSON.parse(chunk));
}

describe('createAppLogger', () => {
  it('dòng log trong request có requestId', () => {
    const logger = createAppLogger();

    const lines = logLines(() => requestContext.run({ requestId: 'req-1' }, () => logger.log('Đã tạo user', 'UsersService')));

    expect(lines).toEqual([expect.objectContaining({ level: 'log', message: 'Đã tạo user', context: 'UsersService', requestId: 'req-1' })]);
  });

  it('dòng log ngoài request không có requestId', () => {
    const [line] = logLines(() => createAppLogger().log('Khởi động xong'));

    expect(line).not.toHaveProperty('requestId');
  });

  it('che mật khẩu, token và header Authorization trong object', () => {
    const [line] = logLines(() =>
      createAppLogger().log('Đăng nhập', {
        email: 'a@example.com',
        password: 'mat-khau',
        accessToken: 'a.b.c',
        refreshToken: 'r-token',
        headers: { Authorization: 'Bearer a.b.c' },
      }),
    );

    expect(JSON.stringify(line)).not.toMatch(/mat-khau|a\.b\.c|r-token/);
    expect(line).toMatchObject({
      params: {
        email: 'a@example.com',
        password: '[REDACTED]',
        accessToken: '[REDACTED]',
        refreshToken: '[REDACTED]',
        headers: { Authorization: '[REDACTED]' },
      },
    });
  });
});
