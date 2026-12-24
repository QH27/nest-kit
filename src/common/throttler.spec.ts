import { accountEmail } from './throttler.js';

describe('accountEmail', () => {
  it('chuẩn hóa email như lúc lưu: bỏ khoảng trắng hai đầu, chữ thường', () => {
    expect(accountEmail({ body: { email: '  An@Example.COM ' } })).toBe('an@example.com');
  });

  it.each([
    ['không có body', undefined],
    ['body không có email', { refreshToken: 'x' }],
    ['email không phải chuỗi', { email: ['an@example.com'] }],
  ])('%s thì trả chuỗi rỗng, throttler account bỏ qua request', (_name, body) => {
    expect(accountEmail({ body })).toBe('');
  });
});
