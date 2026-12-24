# Lộ trình `nest-kit`

Làm lần lượt từng giai đoạn. Mỗi giai đoạn chỉ bắt đầu khi chủ repo đã duyệt giai đoạn trước. Xong giai đoạn thì cập nhật dòng **Trạng thái** của nó, tick các mục trong `docs/SCOPE.md`, rồi dừng chờ duyệt.

Điều kiện hoàn thành của mọi giai đoạn từ 1 trở đi luôn gồm: `npm run build`, `npm run lint`, `npm test` và `npm run test:e2e` chạy qua, không còn server hay watcher nào chạy sau khi kiểm.

## Giai đoạn 0. Chuẩn bị cho agent

**Trạng thái:** xong ngày 2026-12-22, chủ repo duyệt ngày 2026-12-22.

Việc đã làm: cài 8 skill ngoài, viết 4 skill riêng, viết `CLAUDE.md` và `docs/`.

Điều kiện hoàn thành:

- `npx -y skills@1.12.2 list` liệt kê đủ 8 skill ở `docs/SKILLS.md` mục 1.
- `.claude/skills/` có 12 thư mục, `SKILL.md` nào cũng có `name` và `description`.
- Chưa có `package.json` và chưa có file code.

## Giai đoạn 1. Khởi tạo

**Trạng thái:** xong ngày 2026-12-22, chủ repo duyệt ngày 2026-12-24. Khác kế hoạch: `nest new --skip-git` không sinh `.gitignore` nên viết tay (việc 4); đã xóa `AppController`, `AppService` mẫu. Lý do ở bảng quyết định của `docs/ARCHITECTURE.md`.

Việc cần làm:

1. Chạy thử, không ghi gì:

   ```bash
   npx @nestjs/cli@12 new . --skip-git --no-observe --skip-skills --package-manager npm --dry-run
   ```

   Danh sách file sẽ ghi không được có `CLAUDE.md`, `docs/`, `.claude/`, `skills-lock.json`. Có thì dừng và hỏi chủ repo.
2. Chạy lại đúng lệnh trên, bỏ `--dry-run`. `--skip-skills` có lý do ở `docs/SKILLS.md` mục 4.
3. Thêm dòng `@AGENTS.md` vào đầu `CLAUDE.md`: khi đã có `CLAUDE.md` thì Claude Code không tự đọc `AGENTS.md`. Đọc `AGENTS.md`; chỗ nào trái với repo thì ghi thêm dòng vào bảng xung đột ở `docs/SKILLS.md` mục 3.
4. Mở `.gitignore` do CLI sinh: phải có `.env`, `node_modules`, `dist`, `src/generated/`. Thiếu dòng nào thì thêm. Làm việc này trước khi viết bất kỳ biến môi trường nào. Không tạo `.gitignore` trước bước 2: CLI giữ file có sẵn và không ghi bản của nó.
5. Kiểm `package.json` có `"type": "module"` và test chạy bằng Vitest 5. Ghi bản đã cài (`npm ls @nestjs/core @nestjs/cli vitest`) vào `docs/ARCHITECTURE.md` mục 12.
6. Cài `@nestjs/terminus`. Viết `src/infra/health/` với `GET /health` (liveness, không chạm database) và `src/common/configure-app.ts` đặt prefix `api/v1` (trừ `health`, `ready`). `src/main.ts` và e2e cùng gọi `configureApp()`.
7. Viết `.env.example` có `NODE_ENV`, `PORT`.
8. Trong `CLAUDE.md`, bỏ chữ `(chưa kiểm chứng)` ở các lệnh đã chạy được.

Điều kiện hoàn thành:

- `npm run build` thoát mã 0. `npm test` và `npm run test:e2e` chạy qua, có e2e cho `GET /health` trả 200.
- Chạy app bằng `npm run start:prod` ở nền, `curl -i http://localhost:3000/health` trả 200, rồi dừng app theo PID.
- `grep -x ".env" .gitignore` in ra `.env`.
- Dòng đầu `CLAUDE.md` là `@AGENTS.md`.
- `.claude/skills/` vẫn đúng 12 thư mục, không có `nestjs-data`.

## Giai đoạn 2. Nền và auth

**Trạng thái:** xong ngày 2026-12-24, chủ repo duyệt ngày 2026-12-24. Khác kế hoạch: PostgreSQL dev ở cổng `5434`, vì máy có container khác ở 5432 và 5433 (việc 1); thêm migration thứ hai `refresh_token_family_expiry_index`, index cho việc dọn refresh token đã hết hạn (việc 5); `ThrottlerGuard` đặt trong `AppModule`, chạy trước guard đăng nhập (việc 5). Trong `docs/SCOPE.md`, Health check và Tắt an toàn chưa tick: phần Redis và `src/worker.ts` làm ở giai đoạn 4. Lý do ở bảng quyết định của `docs/ARCHITECTURE.md`.

Việc cần làm:

1. Viết `compose.yaml`, chỉ dùng khi dev: service `postgres` dùng image chính thức, khóa major (tra Docker Hub lúc viết), volume riêng, tạo sẵn `nest_kit` và `nest_kit_test`. Chạy `docker compose up -d`.
2. Env: cài `@nestjs/config` và `zod@4`. Viết `src/config/env.schema.ts`, cập nhật `.env.example`. Chủ repo tự tạo `.env`.
3. Nền trong `src/common/`: filter đổi lỗi theo bảng ở `docs/ARCHITECTURE.md` mục 6, middleware request ID, `request-context.ts`, logger JSON, Swagger ở `/docs`.
4. Prisma 7:

   ```bash
   npm install -D prisma@7 dotenv tsx @types/pg
   npm install @prisma/client@7 @prisma/adapter-pg@7 pg
   ```

   Tự viết `prisma/schema.prisma` (generator `prisma-client`, `output = "../src/generated/prisma"`, datasource `postgresql`) và `prisma7.config.ts`. Không chạy `prisma init`. Viết `src/infra/prisma/`. Tạo migration đầu tiên bằng `npx prisma migrate dev --name init`. Thêm `GET /ready` dùng `PrismaHealthIndicator`.
5. Auth: cài `@nestjs/authentication`, `@nestjs/authorization`, `@nestjs/throttler`. Viết `src/modules/users/` và `src/modules/auth/` theo `docs/ARCHITECTURE.md` mục 7, gồm `PrismaAuthenticationStore`. Throttle đăng nhập, đếm trong bộ nhớ cho tới giai đoạn 4.
6. Kiểm các mục trong `docs/ARCHITECTURE.md` mục 13 mà giai đoạn này dùng tới, ghi kết quả vào bảng quyết định.

Điều kiện hoàn thành:

- `npm ls prisma @prisma/client @prisma/adapter-pg` chỉ có bản 7.x.
- E2e `test/auth.e2e-spec.ts` chạy qua và phủ:
  - `register` trả 201 cùng body với login; trùng email trả 409 `conflict`; email sai định dạng trả 400 `validation_failed` có `fieldErrors`.
  - `login` trả 200; sai mật khẩu và email không tồn tại cùng trả 401 `invalid_credentials`.
  - `GET /auth/me` có token trả 200; không token trả 401 `missing_credentials`; token sai trả 401 `invalid_token`.
  - `refresh` trả 200 với cặp token mới. Dùng lại refresh token cũ trả 401 `refresh_token_reused`, sau đó refresh token mới của cùng phiên cũng trả 401.
  - `logout` trả 204, refresh token đó sau đó trả 401.
  - Đăng nhập hai thiết bị, `logout-all` trả 204, refresh token của cả hai sau đó trả 401.
  - Mọi body lỗi có `statusCode`, `errorCode`, `message`, `requestId`, và `requestId` bằng header `X-Request-Id`.
- `authenticationStoreContract()` chạy qua trên database `nest_kit_test`.
- `/docs` liệt kê đủ sáu route `/auth`. `GET /ready` trả 200 khi database chạy.
- Đã tick trong `docs/SCOPE.md`: các mục Nền (trừ phần Redis của health check), Đăng ký, Đăng nhập, Xoay vòng refresh token, Đăng xuất mọi thiết bị.

## Giai đoạn 3. CRUD mẫu

**Trạng thái:** chưa bắt đầu. `PATCH` nhận `version` trong body theo contract v2.

Việc cần làm:

1. Model `Product` theo `docs/ARCHITECTURE.md` mục 5: `id`, `name`, `sku` (unique khi chưa xóa), `priceAmount`, `priceCurrency`, `ownerId`, `version`, `deletedAt`, `createdAt`, `updatedAt`, index theo cột lọc và sắp xếp. Model `AuditLog`.
2. `src/modules/products/` đủ các file ở `docs/ARCHITECTURE.md` mục 4: `GET /products` (cursor, sort, filter), `GET /products/:id`, `POST /products`, `PATCH /products/:id` (có `version`), `DELETE /products/:id` (soft delete), `GET /admin/products` (offset).
3. `src/common/pagination.ts` và `src/common/sort.ts`.
4. Policy: admin làm được mọi việc, user chỉ sửa và xóa sản phẩm của mình.
5. Ghi sản phẩm và audit log trong cùng một transaction.

Điều kiện hoàn thành:

- E2e `test/products.e2e-spec.ts` chạy qua và phủ: 201, 200, 204 đúng route; 400; 401; 403 khi user sửa sản phẩm của người khác; 404 khi id không tồn tại và sau khi đã xóa.
- 25 sản phẩm cùng `createdAt`, đọc hết bằng `limit=10`: không trùng, không sót, trang cuối có `nextCursor: null`. `limit=101` trả 400.
- `GET /admin/products?page=2&pageSize=10` trả đúng `total`. Sort `-priceAmount,name` và từng filter có test.
- Hai `PATCH` cùng `version`: cái đầu 200, cái sau 409 `conflict`.
- Lỗi giữa transaction thì không có cả sản phẩm lẫn audit log.
- Test đếm query qua `$on('query')`: `GET /products` chạy số query cố định, không đổi theo số dòng.
- Swagger mô tả đủ các route products. Đã tick các mục SQL tương ứng trong `docs/SCOPE.md`.
- Báo chủ repo: `web-kit` và `flutter-kit` bắt đầu nối API được.

## Giai đoạn 4. Redis và queue

**Trạng thái:** chưa bắt đầu. Cần Redis 6.2 trở lên, `maxmemory-policy noeviction`, bật AOF (việc 1).

Việc cần làm:

1. Thêm service `redis` vào `compose.yaml`: image chính thức, khóa major, chạy với `--maxmemory-policy noeviction --appendonly yes`.
2. Cài:

   ```bash
   npm install @nestjs/bullmq bullmq@6 ioredis @nestjs/cache-manager cache-manager @keyv/redis keyv cacheable @nestjs/locks @nestjs/mail
   ```

   Storage cho throttler: `@nest-lab/throttler-storage-redis` (chủ repo duyệt). Bản 1.2.0 khai peer Nest tới `^11`: tra bản mới trước khi cài; chưa có bản khai Nest 12 thì hỏi chủ repo.
3. `src/infra/redis/`: client, store cache, storage throttler, `redis-lock.store.ts`. Thêm `REDIS_URL` vào env schema và `.env.example`. `/ready` kiểm cả Redis.
4. Cache `GET /products/:id`, xóa cache khi `PATCH` và `DELETE`.
5. `src/infra/queue/`, `src/worker.ts`, `src/worker.module.ts`, script `start:worker` trong `package.json`.
6. `src/infra/mail/` và `src/modules/notifications/`: đăng ký xong thì đẩy job gửi email chào mừng (skill `add-queue-job`).

Điều kiện hoàn thành:

- Lần đọc thứ hai `GET /products/:id` không chạy query; sau `PATCH` thì đọc lại từ database.
- Vượt giới hạn đăng nhập trả 429 `rate_limited` có header `Retry-After`. Hai instance app trong cùng một test dùng chung bộ đếm.
- `lockStoreContract()` chạy qua trên Redis thật.
- Chạy processor email hai lần với cùng job: `InMemoryMailTransport` chỉ có một email.
- Job ném `UnrecoverableError` vào trạng thái failed ngay, không thử lại; `job.retry()` chạy lại được nó.
- Worker tắt: đăng ký vẫn trả 201, job nằm ở waiting. Bật worker: job chuyển sang completed. API không bao giờ chạy processor.
- Gửi `SIGTERM` cho worker: thoát mã 0.

## Giai đoạn 5. Phần còn lại của SCOPE

**Trạng thái:** chưa bắt đầu. Chỉ thêm khi có project thật cần tới.

Việc cần làm:

- Chọn mục chưa tick trong `docs/SCOPE.md` mà project cần. Làm bằng skill `add-module`, `add-query` hoặc `add-queue-job`.
- Mục ghi "chốt contract trước khi làm" (OTP, Google, upload, WebSocket): viết đề xuất cho `docs/API_CONTRACT.md`, chờ chủ repo duyệt, tăng số phiên bản ở tiêu đề, nhắc chủ repo chép sang `web-kit` và `flutter-kit`.
- Cần thư viện ngoài (xử lý ảnh, CSV/Excel, Firebase, Stripe): hỏi chủ repo trước khi cài, ghi vào bảng quyết định.

Điều kiện hoàn thành của từng mục: đạt "Thế nào là xong một việc" trong `CLAUDE.md` và đã tick trong `docs/SCOPE.md`.
