// Prisma CLI không tự đọc .env. dotenv nạp .env nếu có; biến đã đặt sẵn trong shell được giữ nguyên.
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  // Đọc process.env thay vì env() của prisma/config: env() ném lỗi khi thiếu biến, kể cả với prisma generate
  // (không cần database). Lệnh migrate thiếu DATABASE_URL vẫn báo lỗi.
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
