import { envSchema } from './env.schema.js';

const valid = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgresql://nest_kit:nest_kit@localhost:5434/nest_kit',
  JWT_SECRET: 'a'.repeat(32),
};

describe('envSchema', () => {
  it('đổi PORT sang số, PRISMA_LOG_QUERIES mặc định false', () => {
    expect(envSchema.parse({ ...valid, PORT: '3010' })).toEqual({
      ...valid,
      PORT: 3010,
      PRISMA_LOG_QUERIES: false,
    });
  });

  it('PORT mặc định 3000', () => {
    expect(envSchema.parse(valid).PORT).toBe(3000);
  });

  it('PRISMA_LOG_QUERIES nhận chuỗi "true"', () => {
    expect(envSchema.parse({ ...valid, PRISMA_LOG_QUERIES: 'true' }).PRISMA_LOG_QUERIES).toBe(true);
  });

  it.each([
    ['thiếu NODE_ENV', { ...valid, NODE_ENV: undefined }],
    ['NODE_ENV lạ', { ...valid, NODE_ENV: 'staging' }],
    ['thiếu DATABASE_URL', { ...valid, DATABASE_URL: undefined }],
    ['DATABASE_URL không phải PostgreSQL', { ...valid, DATABASE_URL: 'mysql://localhost/nest_kit' }],
    ['JWT_SECRET ngắn hơn 32 byte', { ...valid, JWT_SECRET: 'a'.repeat(31) }],
  ])('từ chối khi %s', (_name, env) => {
    expect(envSchema.safeParse(env).success).toBe(false);
  });
});
