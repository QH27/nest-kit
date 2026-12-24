import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ServiceUnavailableException } from '@nestjs/common';
import { HealthCheckService } from '@nestjs/terminus';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/common/configure-app.js';

async function createApp(override?: (builder: ReturnType<typeof Test.createTestingModule>) => void) {
  const builder = Test.createTestingModule({ imports: [AppModule] });
  override?.(builder);
  const moduleFixture: TestingModule = await builder.compile();
  const app: INestApplication<App> = moduleFixture.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
}

describe('Health (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health trả 200, nằm ngoài prefix /api/v1', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);

    expect(res.body).toEqual({ status: 'ok', info: {}, error: {}, details: {} });
  });

  it('GET /ready trả 200 khi database trả lời', async () => {
    const res = await request(app.getHttpServer()).get('/ready').expect(200);

    expect(res.body).toMatchObject({
      status: 'ok',
      info: { database: { status: 'up' } },
      error: {},
      details: { database: { status: 'up' } },
    });
  });
});

describe('Health khi terminus báo 503 (e2e)', () => {
  const shuttingDown = { status: 'shutting_down', info: {}, error: {}, details: {} };
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createApp((builder) =>
      builder.overrideProvider(HealthCheckService).useValue({
        check: () => Promise.reject(new ServiceUnavailableException(shuttingDown)),
      }),
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health giữ nguyên 503 và body của terminus, không đổi sang 500 của contract', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(503);

    expect(res.body).toEqual(shuttingDown);
  });
});
