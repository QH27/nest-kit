import type { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import request, { type Response } from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/common/configure-app.js';
import { PrismaService } from '../src/infra/prisma/prisma.service.js';
import { UsersRepository } from '../src/modules/users/users.repository.js';
import { truncateAllTables } from './database.js';

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const PASSWORD = 'mat-khau-dung-1';

interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

// Body lỗi theo contract, requestId bằng header X-Request-Id.
function expectError(res: Response, statusCode: number, errorCode: string): void {
  expect(res.status).toBe(statusCode);
  expect(res.headers['x-request-id']).toEqual(expect.any(String));
  expect(res.body).toEqual({ statusCode, errorCode, message: expect.any(String), requestId: res.headers['x-request-id'] });
}

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let emailCount = 0;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      // Cost mặc định của scrypt tốn khoảng 0,3 giây và 128 MiB mỗi lần hash.
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    await truncateAllTables(app.get(PrismaService));
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  // Mỗi test một email: throttler account đếm theo email cộng IP (5 lần mỗi 15 phút).
  function newEmail(): string {
    emailCount += 1;
    return `user${emailCount}@example.com`;
  }

  // Tạo user qua repository thay vì POST /auth/register: route đó chỉ cho 10 lần mỗi giờ mỗi IP.
  async function createUser(): Promise<string> {
    const email = newEmail();
    const passwordHash = await app.get(PasswordHasher).hash(PASSWORD);
    await app.get(UsersRepository).create({ email, name: 'Người thử', passwordHash });
    return email;
  }

  async function login(email: string): Promise<TokenPair> {
    const res = await http().post('/api/v1/auth/login').send({ email, password: PASSWORD }).expect(200);
    return res.body;
  }

  const refresh = (refreshToken: string) => http().post('/api/v1/auth/refresh').send({ refreshToken });

  describe('POST /api/v1/auth/register', () => {
    it('trả 201 cùng body với login; email lưu chữ thường, id là UUIDv7', async () => {
      const email = newEmail();

      const registered = await http()
        .post('/api/v1/auth/register')
        .send({ email: email.toUpperCase(), password: PASSWORD, name: '  An  ' })
        .expect(201);

      expect(registered.body).toEqual({
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        expiresIn: 900,
        user: {
          id: expect.stringMatching(UUID_V7),
          email,
          name: 'An',
          role: 'user',
          createdAt: expect.stringMatching(ISO_UTC),
        },
      });
      const loggedIn = await http().post('/api/v1/auth/login').send({ email, password: PASSWORD }).expect(200);
      expect(loggedIn.body).toEqual({ ...registered.body, accessToken: expect.any(String), refreshToken: expect.any(String) });
    });

    it('email đã đăng ký (khác hoa thường) trả 409 conflict', async () => {
      const email = newEmail();
      await http().post('/api/v1/auth/register').send({ email, password: PASSWORD, name: 'An' }).expect(201);

      const res = await http().post('/api/v1/auth/register').send({ email: email.toUpperCase(), password: PASSWORD, name: 'An' });

      expectError(res, 409, 'conflict');
    });

    it('email sai định dạng trả 400 validation_failed có fieldErrors', async () => {
      const res = await http().post('/api/v1/auth/register').send({ email: 'khong-phai-email', password: PASSWORD, name: 'An' });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        statusCode: 400,
        errorCode: 'validation_failed',
        message: expect.any(String),
        fieldErrors: [{ field: 'email', message: expect.any(String) }],
        requestId: res.headers['x-request-id'],
      });
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('trả 200 với cặp token và user', async () => {
      const email = await createUser();

      const res = await http().post('/api/v1/auth/login').send({ email, password: PASSWORD }).expect(200);

      expect(res.body).toEqual({
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        expiresIn: 900,
        user: { id: expect.stringMatching(UUID_V7), email, name: 'Người thử', role: 'user', createdAt: expect.stringMatching(ISO_UTC) },
      });
    });

    it('sai mật khẩu và email không tồn tại trả cùng 401 invalid_credentials', async () => {
      const email = await createUser();

      const wrongPassword = await http().post('/api/v1/auth/login').send({ email, password: 'sai-mat-khau' });
      const unknownEmail = await http().post('/api/v1/auth/login').send({ email: newEmail(), password: PASSWORD });

      expectError(wrongPassword, 401, 'invalid_credentials');
      expectError(unknownEmail, 401, 'invalid_credentials');
      expect(unknownEmail.body.message).toBe(wrongPassword.body.message);
    });
  });

  describe('GET /api/v1/auth/me', () => {
    it('có access token trả 200 và user', async () => {
      const email = await createUser();
      const loggedIn = await http().post('/api/v1/auth/login').send({ email, password: PASSWORD }).expect(200);

      const res = await http().get('/api/v1/auth/me').set('Authorization', `Bearer ${loggedIn.body.accessToken}`).expect(200);

      expect(res.body).toEqual(loggedIn.body.user);
    });

    it('không có token trả 401 missing_credentials kèm WWW-Authenticate', async () => {
      const res = await http().get('/api/v1/auth/me');

      expectError(res, 401, 'missing_credentials');
      expect(res.headers['www-authenticate']).toMatch(/^Bearer/);
    });

    it.each([
      ['không phải JWT', () => Promise.resolve('khong-phai-jwt')],
      [
        'payload bị sửa, giữ chữ ký cũ',
        async () => {
          const { accessToken } = await login(await createUser());
          const [header, payload, signature] = accessToken.split('.');
          const claims = JSON.parse(Buffer.from(payload ?? '', 'base64url').toString());
          const forged = Buffer.from(JSON.stringify({ ...claims, sub: '0193f5a2-7c4e-7000-8000-000000000001' })).toString('base64url');
          return [header, forged, signature].join('.');
        },
      ],
    ])('token %s trả 401 invalid_token', async (_name, makeToken) => {
      const res = await http()
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${await makeToken()}`);

      expectError(res, 401, 'invalid_token');
      expect(res.headers['www-authenticate']).toContain('error="invalid_token"');
    });
  });

  describe('POST /api/v1/auth/refresh', () => {
    it('trả 200 với cặp token mới, access token mới dùng được', async () => {
      const first = await login(await createUser());

      const res = await refresh(first.refreshToken).expect(200);

      expect(res.body).toEqual({ accessToken: expect.any(String), refreshToken: expect.any(String), expiresIn: 900 });
      expect(res.body.refreshToken).not.toBe(first.refreshToken);
      await http().get('/api/v1/auth/me').set('Authorization', `Bearer ${res.body.accessToken}`).expect(200);
    });

    it('dùng lại refresh token cũ trả 401 refresh_token_reused, sau đó refresh token mới của phiên đó cũng bị từ chối', async () => {
      const first = await login(await createUser());
      const second: TokenPair = (await refresh(first.refreshToken).expect(200)).body;

      expectError(await refresh(first.refreshToken), 401, 'refresh_token_reused');
      expectError(await refresh(second.refreshToken), 401, 'refresh_token_invalid');
    });

    it('refresh token không tồn tại trả 401 refresh_token_invalid', async () => {
      expectError(await refresh('khong-ton-tai'), 401, 'refresh_token_invalid');
    });

    it('thiếu refreshToken trả 400 validation_failed', async () => {
      const res = await http().post('/api/v1/auth/refresh').send({});

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ errorCode: 'validation_failed', fieldErrors: [{ field: 'refreshToken' }] });
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('trả 204, sau đó refresh token đó trả 401', async () => {
      const { refreshToken } = await login(await createUser());

      const res = await http().post('/api/v1/auth/logout').send({ refreshToken }).expect(204);

      expect(res.body).toEqual({});
      expectError(await refresh(refreshToken), 401, 'refresh_token_invalid');
    });

    it('refresh token không tồn tại vẫn trả 204', async () => {
      await http().post('/api/v1/auth/logout').send({ refreshToken: 'khong-ton-tai' }).expect(204);
    });
  });

  describe('POST /api/v1/auth/logout-all', () => {
    it('đăng nhập hai thiết bị, logout-all trả 204, refresh token của cả hai trả 401', async () => {
      const email = await createUser();
      const phone = await login(email);
      const laptop = await login(email);

      await http().post('/api/v1/auth/logout-all').set('Authorization', `Bearer ${phone.accessToken}`).expect(204);

      expectError(await refresh(phone.refreshToken), 401, 'refresh_token_invalid');
      expectError(await refresh(laptop.refreshToken), 401, 'refresh_token_invalid');
    });

    it('không có token trả 401 missing_credentials', async () => {
      expectError(await http().post('/api/v1/auth/logout-all'), 401, 'missing_credentials');
    });
  });

  describe('Rate limit đăng nhập', () => {
    it('lần thứ 6 trong 15 phút cho một email từ một IP trả 429 rate_limited kèm Retry-After', async () => {
      const email = newEmail();
      for (let attempt = 1; attempt <= 5; attempt += 1) {
        expectError(await http().post('/api/v1/auth/login').send({ email, password: 'sai' }), 401, 'invalid_credentials');
      }

      const res = await http().post('/api/v1/auth/login').send({ email, password: 'sai' });

      expectError(res, 429, 'rate_limited');
      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    });

    it('ThrottlerGuard chạy trước guard đăng nhập: request bị 401 vẫn được đếm', async () => {
      const res = await http().get('/api/v1/auth/me').set('Authorization', 'Bearer doan-bua');

      expectError(res, 401, 'invalid_token');
      expect(res.headers['x-ratelimit-limit']).toBe('100');
    });
  });

  describe('Swagger', () => {
    it('/docs-json liệt kê đủ sáu route /auth và các lỗi của login', async () => {
      const res = await http().get('/docs-json').expect(200);
      const paths: Record<string, Record<string, { responses: Record<string, unknown> }>> = res.body.paths;

      const routes = Object.entries(paths)
        .filter(([path]) => path.startsWith('/api/v1/auth/'))
        .flatMap(([path, operations]) => Object.keys(operations).map((method) => `${method.toUpperCase()} ${path}`));
      expect(routes.sort()).toEqual([
        'GET /api/v1/auth/me',
        'POST /api/v1/auth/login',
        'POST /api/v1/auth/logout',
        'POST /api/v1/auth/logout-all',
        'POST /api/v1/auth/refresh',
        'POST /api/v1/auth/register',
      ]);
      expect(Object.keys(paths['/api/v1/auth/login']?.post?.responses ?? {}).sort()).toEqual(['200', '400', '401', '429']);
    });
  });
});
