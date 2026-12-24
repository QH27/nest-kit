# Phạm vi `nest-kit`

Mỗi dòng: việc, file dự kiến, nguồn. Tick `[x]` khi việc đạt "Thế nào là xong một việc" trong `CLAUDE.md`. Đường dẫn theo `docs/ARCHITECTURE.md`.

Nguồn:

- **có sẵn**: gói chính hãng làm gần hết, repo chỉ cấu hình và nối vào.
- **ghép lại**: gói chính hãng cộng phần repo tự viết (store, đổi lỗi, nối hai gói).
- **tự viết**: không có gói chính hãng cho việc này; có thể cần thư viện ngoài, chọn khi làm và ghi vào bảng quyết định.

Dòng format: `- [ ] Việc | file dự kiến | nguồn: ghi chú`

## Nền

- [x] Validate env | `src/config/env.schema.ts` | có sẵn: `@nestjs/config` với `validationSchema` Zod
- [x] Exception filter | `src/common/http-exception.filter.ts` | ghép lại: đổi lỗi của Nest, auth, throttler sang contract
- [x] Request ID trong log | `src/common/request-id.middleware.ts`, `src/common/request-context.ts`, `src/common/logger.ts` | tự viết: middleware, AsyncLocalStorage, `ConsoleLogger` JSON
- [x] Swagger | `src/common/swagger.ts`, `src/main.ts` | có sẵn: `@nestjs/swagger`, Zod 4.2+ tự sinh schema
- [ ] Health check | `src/infra/health/` | ghép lại: `@nestjs/terminus` với `PrismaHealthIndicator`, indicator Redis tự viết. Đã có `/health` và `/ready` kiểm database (giai đoạn 2); indicator Redis làm ở giai đoạn 4
- [ ] Tắt an toàn | `src/main.ts`, `src/worker.ts` | có sẵn: `enableShutdownHooks()`, `gracefulShutdownTimeoutMs` của terminus. API đã có (giai đoạn 2); `src/worker.ts` làm ở giai đoạn 4

## Auth

- [x] Đăng ký | `src/modules/auth/auth.controller.ts`, `src/modules/auth/credentials.service.ts` | ghép lại: `PasswordHasher`, `TokenService` của `@nestjs/authentication`
- [x] Đăng nhập | `src/modules/auth/auth.controller.ts`, `src/modules/auth/credentials.service.ts` | ghép lại: `PasswordHasher.verify()` chống lộ email, `TokenService.issue()`
- [x] Xoay vòng refresh token | `src/modules/auth/prisma-authentication.store.ts` | ghép lại: `TokenService.refresh()`, store Prisma, `authenticationStoreContract()`
- [x] Đăng xuất mọi thiết bị | `src/modules/auth/auth.controller.ts` | có sẵn: `TokenService.revokeAll()`
- [ ] Phân quyền theo vai trò | `src/modules/products/products.policy.ts` | có sẵn: `@nestjs/authorization`, `@Can()`
- [ ] Phân quyền theo chủ sở hữu | `src/modules/products/products.policy.ts`, `src/modules/products/products.service.ts` | có sẵn: `AuthorizationService.authorize()` sau khi nạp bản ghi
- [ ] OTP | `src/modules/auth/` | ghép lại: MFA TOTP và mã qua email của `@nestjs/authentication`, store `mfa`, `magicLinkCodes`; chốt contract trước khi làm
- [ ] Đăng nhập Google | `src/modules/auth/google-account.resolver.ts` | ghép lại: `oidc` với preset `google()`, `OidcAccountResolver`, store `sessions`, `oidcStates`, `handoffs` cho mobile; chốt contract trước khi làm

## SQL

- [ ] CRUD | `src/modules/products/` | tự viết: module mẫu chuẩn
- [ ] Phân trang cursor | `src/common/pagination.ts`, `src/modules/products/products.repository.ts` | tự viết: `cursor: { id }` của Prisma, `id` là cột sort cuối
- [ ] Phân trang offset | `src/modules/products/products-admin.controller.ts`, `src/modules/products/products.repository.ts` | tự viết: `skip`, `take`, `count()` trong một transaction
- [ ] Sort | `src/common/sort.ts`, `src/modules/products/products.schemas.ts` | tự viết: `?sort=-createdAt,name`, danh sách field cho phép
- [ ] Filter | `src/modules/products/products.schemas.ts`, `src/modules/products/products.repository.ts` | tự viết: mỗi bộ lọc một query param
- [ ] Transaction | `src/modules/products/products.repository.ts` | có sẵn: `$transaction` của Prisma
- [ ] Chống ghi đè đồng thời | `src/modules/products/products.repository.ts` | tự viết: cột `version`, `SELECT ... FOR UPDATE` khi đọc rồi sửa
- [ ] Soft delete | `src/modules/products/products.repository.ts`, `prisma/schema.prisma` | tự viết: cột `deletedAt`, partial unique index
- [ ] Audit log | `prisma/schema.prisma`, `src/modules/products/products.repository.ts` | tự viết: bảng `audit_logs` ghi cùng transaction
- [ ] Upsert | `src/modules/products/products.repository.ts` | có sẵn: `upsert()` của Prisma theo `sku`
- [ ] Tìm kiếm | `src/modules/products/products.repository.ts`, `prisma/migrations/` | tự viết: `pg_trgm` và index GIN tạo trong migration SQL
- [ ] Báo cáo theo tuần/tháng | `src/modules/reports/reports.repository.ts` | tự viết: `$queryRaw` có tham số, gom nhóm theo `Asia/Ho_Chi_Minh`
- [ ] Seed | `prisma/seed.ts`, `prisma7.config.ts` | có sẵn: `prisma db seed`, chạy bằng `tsx`

## Redis

- [ ] Cache và xóa cache | `src/infra/redis/`, `src/modules/products/products.service.ts` | có sẵn: `@nestjs/cache-manager` với `@keyv/redis`, xóa theo key
- [ ] Rate limit | `src/infra/redis/` | ghép lại: `@nestjs/throttler` với storage Redis
- [ ] Distributed lock | `src/infra/redis/redis-lock.store.ts` | ghép lại: `@nestjs/locks` với `LockStore` Redis tự viết, `lockStoreContract()`
- [ ] OTP có TTL | `src/modules/auth/`, `src/infra/redis/` | ghép lại: store mã OTP của `@nestjs/authentication` đặt trên Redis có TTL
- [ ] Bảng xếp hạng | `src/modules/reports/leaderboard.service.ts` | tự viết: sorted set của Redis qua ioredis

## Queue

- [ ] Gửi email | `src/modules/notifications/email.jobs.ts`, `src/modules/notifications/email.processor.ts`, `src/infra/mail/` | ghép lại: `@nestjs/bullmq` và `@nestjs/mail`
- [ ] Retry và backoff | `src/modules/notifications/email.jobs.ts` | có sẵn: `attempts`, `backoff`, `UnrecoverableError` của BullMQ
- [ ] Job trễ | `src/modules/notifications/` | có sẵn: option `delay` của BullMQ
- [ ] Job định kỳ | `src/modules/reports/reports.processor.ts` | có sẵn: `upsertJobScheduler()` của BullMQ
- [ ] Xem lại job lỗi | `src/infra/queue/failed-jobs.ts` | có sẵn: `removeOnFail`, `queue.getFailed()`, `job.retry()`
- [ ] Chống chạy trùng | `src/modules/notifications/email.jobs.ts`, `src/modules/notifications/email.processor.ts` | ghép lại: `jobId` theo công việc và processor an toàn khi chạy hai lần
- [ ] Job cha con | `src/modules/files/` | có sẵn: `FlowProducer` qua `BullModule.registerFlowProducer()`
- [ ] Worker riêng | `src/worker.ts`, `src/worker.module.ts` | tự viết: `createApplicationContext`, processor chỉ khai báo ở worker

## Realtime

- [ ] WebSocket có đăng nhập và room | `src/modules/realtime/realtime.gateway.ts` | ghép lại: `@nestjs/websockets`, `@nestjs/platform-socket.io`, xác thực bằng `@nestjs/authentication`; chốt contract trước khi làm
- [ ] Server-Sent Events | `src/modules/realtime/realtime.controller.ts` | có sẵn: `@Sse()`; tự viết phần đóng stream khi token bị thu hồi

## File

- [ ] Upload bằng presigned URL | `src/modules/files/`, `src/infra/storage/` | có sẵn: `signedUpload()` của `@nestjs/storage`; chốt contract trước khi làm
- [ ] Resize ảnh qua queue | `src/modules/files/image-resize.processor.ts` | ghép lại: BullMQ và thư viện xử lý ảnh ngoài
- [ ] Import CSV/Excel dạng stream | `src/modules/files/` | tự viết: stream qua `@nestjs/storage`, thư viện đọc CSV/Excel ngoài
- [ ] Export CSV/Excel dạng stream | `src/modules/files/` | tự viết: stream response, thư viện ghi CSV/Excel ngoài

## Tích hợp

- [ ] Email | `src/infra/mail/` | có sẵn: `@nestjs/mail`
- [ ] FCM | `src/modules/notifications/fcm.service.ts` | tự viết: SDK Firebase Admin, gửi qua queue
- [ ] Nhận webhook có verify chữ ký | `src/modules/payments/payments-webhook.controller.ts` | ghép lại: `@nestjs/webhooks` và `@nestjs/outbox` với `fromPrisma`
- [ ] Thanh toán VNPay sandbox | `src/modules/payments/` | tự viết: ký và verify HMAC theo tài liệu VNPay
- [ ] Thanh toán MoMo sandbox | `src/modules/payments/` | tự viết: ký và verify HMAC theo tài liệu MoMo
- [ ] Thanh toán Stripe sandbox | `src/modules/payments/` | ghép lại: SDK Stripe, scheme `stripe` của `@nestjs/webhooks`, `@nestjs/idempotency` cho `POST` tạo thanh toán
- [ ] Gọi API ngoài có timeout | `src/modules/payments/` | có sẵn: `ResilienceService` của `@nestjs/resilience`

## Test

- [ ] Unit test service | `src/modules/**/*.service.spec.ts` | có sẵn: Vitest, `Test.createTestingModule`
- [ ] E2e với database thật | `test/*.e2e-spec.ts` | ghép lại: Supertest, PostgreSQL `nest_kit_test`, `prisma migrate deploy` trong global setup

## Ngoài phạm vi

CI/CD, Dockerfile, Kubernetes, microservice, RabbitMQ, Kafka, GraphQL.
