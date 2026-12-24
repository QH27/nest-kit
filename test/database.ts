import type { PrismaService } from '../src/infra/prisma/prisma.service.js';

// Xóa dữ liệu mọi bảng (trừ bảng migration của Prisma) trước mỗi file e2e. Chỉ chạy trên database test:
// vitest.config.e2e.ts dừng ngay nếu TEST_DATABASE_URL không trỏ tới database tên kết thúc bằng _test.
export async function truncateAllTables(prisma: PrismaService): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map(({ tablename }) => `"${tablename}"`).join(', ')}`);
}
