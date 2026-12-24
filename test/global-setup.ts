import { execSync } from 'node:child_process';

// Chạy một lần trước các file e2e. vitest.config.e2e.ts đã kiểm TEST_DATABASE_URL (tên database có đuôi _test)
// và đặt DATABASE_URL bằng giá trị đó, nên migration được áp lên database test.
export default function setup(): void {
  execSync('npx prisma migrate deploy', { stdio: 'inherit' });
}
