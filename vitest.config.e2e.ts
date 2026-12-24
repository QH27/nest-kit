import { defineConfig } from 'vitest/config';

// E2e chạy trên PostgreSQL thật, database chỉ dùng cho test. Ví dụ:
// TEST_DATABASE_URL=postgresql://nest_kit:nest_kit@localhost:5434/nest_kit_test npm run test:e2e
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) {
  throw new Error('Thiếu TEST_DATABASE_URL: e2e cần một database PostgreSQL chỉ dùng cho test.');
}
// E2e xóa dữ liệu các bảng, nên chỉ chạy trên database có tên kết thúc bằng _test.
const testDatabaseName = new URL(testDatabaseUrl).pathname.slice(1);
if (!testDatabaseName.endsWith('_test')) {
  throw new Error(`TEST_DATABASE_URL phải trỏ tới database tên kết thúc bằng _test, đang là "${testDatabaseName}".`);
}
// Lệnh con của tiến trình chính (prisma migrate deploy trong test/global-setup.ts) cũng dùng database test.
// dotenv trong prisma7.config.ts không ghi đè biến đã có, nên DATABASE_URL của .env không được dùng.
process.env.DATABASE_URL = testDatabaseUrl;

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: ['./test/global-setup.ts'],
    // Mọi file dùng chung một database nên chạy tuần tự.
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl,
      JWT_SECRET: 'e2e-test-only-secret-do-not-use-elsewhere',
    },
  },
});
