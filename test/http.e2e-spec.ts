import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/common/configure-app.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('HTTP: request ID, lỗi, Swagger (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('route không tồn tại trả 404 not_found, requestId trong body bằng header X-Request-Id', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/khong-co').expect(404);

    expect(res.headers['x-request-id']).toMatch(UUID);
    expect(res.body).toEqual({
      statusCode: 404,
      errorCode: 'not_found',
      message: expect.any(String),
      requestId: res.headers['x-request-id'],
    });
  });

  it('giữ X-Request-Id hợp lệ do client gửi', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/khong-co').set('X-Request-Id', 'web-kit.req_42').expect(404);

    expect(res.headers['x-request-id']).toBe('web-kit.req_42');
    expect(res.body.requestId).toBe('web-kit.req_42');
  });

  it.each([
    ['có ký tự lạ', 'id with spaces'],
    ['dài quá 128 ký tự', 'a'.repeat(129)],
  ])('thay X-Request-Id %s bằng UUID mới', async (_name, requestId) => {
    const res = await request(app.getHttpServer()).get('/health').set('X-Request-Id', requestId).expect(200);

    expect(res.headers['x-request-id']).toMatch(UUID);
  });

  it('body JSON hỏng trả 400 validation_failed, không có fieldErrors', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/khong-co')
      .set('Content-Type', 'application/json')
      .send('{"email":')
      .expect(400);

    expect(res.body).toEqual({
      statusCode: 400,
      errorCode: 'validation_failed',
      message: expect.any(String),
      requestId: res.headers['x-request-id'],
    });
  });

  it('GET /docs-json trả document OpenAPI, ngoài prefix /api/v1', async () => {
    const res = await request(app.getHttpServer()).get('/docs-json').expect(200);

    expect(res.body.openapi).toMatch(/^3\./);
    expect(res.headers['x-request-id']).toMatch(UUID);
  });
});
