# Kiến trúc `nest-kit`

Một API NestJS 12 (ESM, Express adapter) và một tiến trình worker chạy queue, dùng chung code. Dữ liệu ở PostgreSQL qua Prisma 7. Cache, lock và queue ở Redis. Mọi response và lỗi theo `docs/API_CONTRACT.md`.

## 1. Cây thư mục đích

```text
prisma/
  schema.prisma
  migrations/
  seed.ts
src/
  main.ts             khởi động API
  worker.ts           khởi động tiến trình chạy queue, tách khỏi API
  app.module.ts
  config/             schema Zod cho biến môi trường
  common/             exception filter, phân trang, request ID, kiểu dùng chung
  infra/
    prisma/  redis/  queue/  storage/  mail/
  modules/
    auth/  users/  products/  files/  notifications/  payments/  reports/  realtime/
test/                 e2e
```

Thêm so với cây trên, ghi trong bảng quyết định (mục 14):

| Đường dẫn | Là gì |
|---|---|
| `src/worker.module.ts` | Module gốc của worker: import infra và các module có job, khai báo processor. |
| `src/infra/health/` | `GET /health` và `GET /ready` bằng `@nestjs/terminus`. |
| `src/generated/prisma/` | Prisma Client do `prisma generate` sinh ra. Không commit, có trong `.gitignore`. |
| `prisma7.config.ts` | Config của Prisma CLI: đường dẫn schema, migrations, lệnh seed, `DATABASE_URL`. |
| `.env.example` | Danh sách biến môi trường, không có giá trị bí mật. Chủ repo chép thành `.env`. |
| `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.build.json`, `nest-cli.json`, `vitest.config.ts`, `vitest.config.e2e.ts`, `.oxlintrc.json`, `.prettierrc`, `.gitattributes`, `AGENTS.md`, `README.md` | Do `nest new` sinh ra ở giai đoạn 1. |
| `.gitignore` | Viết tay ở giai đoạn 1: `nest new --skip-git` không sinh file này. |
| `compose.yaml` | Chỉ cho dev, chạy bằng Docker Desktop, image chính thức khóa major. PostgreSQL `postgres:18` ở `127.0.0.1:5434`, có database `nest_kit` và `nest_kit_test` (giai đoạn 2). Redis thêm ở giai đoạn 4. |

## 2. Trách nhiệm từng thư mục

| Thư mục | Chứa | Không chứa |
|---|---|---|
| `prisma/` | `prisma/schema.prisma`, migration do `prisma migrate dev` sinh trong `prisma/migrations/`, `prisma/seed.ts` (chạy bằng `tsx`, không dùng DI). | Sửa database bằng tay. |
| `src/main.ts` | `NestFactory.create(AppModule)`, gọi `configureApp(app)`, Swagger, `enableShutdownHooks()`, `listen`. | Logic nghiệp vụ. |
| `src/worker.ts` | `NestFactory.createApplicationContext(WorkerModule)`, `enableShutdownHooks()`. Không mở cổng HTTP. | Controller. |
| `src/app.module.ts` | Import config, infra, module tính năng, filter và guard toàn cục. Không khai báo processor. | Provider của tính năng. |
| `src/config/` | `env.schema.ts`: schema Zod cho `process.env`, truyền vào `ConfigModule.forRoot({ validationSchema })`. Kiểu `Env` suy ra từ schema. | Đọc `process.env` ở nơi khác. |
| `src/common/` | `src/common/http-exception.filter.ts`, `src/common/request-id.middleware.ts`, `src/common/request-context.ts` (AsyncLocalStorage giữ request ID), `src/common/logger.ts`, `src/common/pagination.ts`, `src/common/sort.ts`, `src/common/swagger.ts` (`setupSwagger`, decorator `ApiErrorResponse`), `src/common/throttler.ts` (option của `ThrottlerModule`: throttler `default` và `account`), `src/common/validation.ts` (`ValidationFailedException`, pipe cho `APP_PIPE`), `src/common/configure-app.ts` (middleware request ID, prefix, Swagger: dùng chung cho `main.ts` và e2e), kiểu dùng chung. | Import từ `modules/`. |
| `src/infra/prisma/` | `src/infra/prisma/prisma.service.ts` (`PrismaService` kế thừa `PrismaClient`, adapter `PrismaPg`, `$connect` lúc init, `$disconnect` lúc tắt), `src/infra/prisma/prisma.module.ts`. | Truy vấn của tính năng. |
| `src/infra/redis/` | Client ioredis, store cache (`@keyv/redis`), storage cho throttler, `LockStore` Redis cho `@nestjs/locks`. | Logic nghiệp vụ. |
| `src/infra/queue/` | `BullModule.forRootAsync`, tùy chọn giữ job (`removeOnComplete`, `removeOnFail`), hàm xem và thử lại job lỗi. | Processor (nằm trong module). |
| `src/infra/storage/` | Cấu hình `@nestjs/storage` (S3Disk cho MinIO/R2/S3, LocalDisk khi dev). | Metadata file (nằm trong `modules/files`). |
| `src/infra/mail/` | Cấu hình `@nestjs/mail`: transport SMTP hoặc nhà cung cấp, `LogMailTransport` khi dev, `InMemoryMailTransport` khi test. | Nội dung email (nằm trong `modules/notifications`). |
| `src/infra/health/` | Controller `/health` (liveness, không chạm database) và `/ready` (Prisma, Redis). `health-check.filter.ts` giữ nguyên 503 và body của terminus. | |
| `src/modules/<tên>/` | Một tính năng trọn vẹn: module, controller, service, repository, schema Zod, policy, job, processor, unit test. | Code dùng chung cho nhiều module. |
| `test/` | E2e `<tên>.e2e-spec.ts`, setup tạo database test, helper đăng nhập. | Unit test (nằm cạnh file nguồn). |

Biến môi trường khai báo trong `src/config/env.schema.ts` và `.env.example`, thêm dần theo giai đoạn: `NODE_ENV`, `PORT`, `DATABASE_URL`, `JWT_SECRET` (giai đoạn 2), `PRISMA_LOG_QUERIES` (giai đoạn 2), `REDIS_URL` (giai đoạn 4). `TEST_DATABASE_URL` chỉ dùng cho e2e. Agent không đọc, không ghi `.env`.

## 3. Chiều phụ thuộc

```text
modules  →  infra  →  config
   ↘         ↓
     common (dùng được từ mọi nơi)
```

- `modules` → `infra` → `config`. Không có chiều ngược lại: `infra` không import `modules`, `config` không import gì trong `src/`.
- `common` không import từ `modules`.
- Module này cần module kia thì import module đó và dùng provider nó `exports`. Không đăng ký lại repository hay service của module khác, không import file nội bộ của nó.
- Chỉ `src/infra/prisma/` và file `*.repository.ts` được import từ `src/generated/prisma/`. Service và controller dùng kiểu của module (suy ra từ schema Zod hoặc kiểu response tự khai báo).
- Không dùng `@Global()` cho module tính năng. `ConfigModule` dùng `isGlobal: true`.

## 4. Một module gồm những gì

`src/modules/products` là CRUD mẫu chuẩn. Module khác làm theo nó (skill `add-module`).

```text
src/modules/products/
  products.module.ts             controllers, providers, exports
  products.controller.ts         GET/POST/PATCH/DELETE /products: đọc param, gọi một hàm service, đặt status
  products-admin.controller.ts   GET /admin/products: danh sách offset cho bảng quản trị
  products.service.ts            nghiệp vụ, gọi AuthorizationService.authorize(), ném exception của Nest
  products.repository.ts         truy vấn Prisma và transaction, đổi row sang kiểu response, đổi lỗi Prisma sang exception
  products.schemas.ts            schema Zod cho body, query, response và kiểu suy ra
  products.policy.ts             @Policy(): ai được làm gì (vai trò, chủ sở hữu)
  products.service.spec.ts       unit test của service, repository được mock
test/products.e2e-spec.ts        e2e qua HTTP với database thật
```

Tổng quát cho module `<tên>`: `src/modules/<tên>/<tên>.module.ts`, `src/modules/<tên>/<tên>.controller.ts`, `src/modules/<tên>/<tên>.service.ts`, `src/modules/<tên>/<tên>.repository.ts`, `src/modules/<tên>/<tên>.schemas.ts`, `src/modules/<tên>/<tên>.policy.ts`, `src/modules/<tên>/<tên>.service.spec.ts`; module có job thêm `src/modules/<tên>/<tên>.jobs.ts` và `src/modules/<tên>/<tên>.processor.ts`; e2e ở `test/<tên>.e2e-spec.ts`.

- **Controller** chỉ lo HTTP: `@Body({ schema })`, `@Query()`, `@Param()` có schema, `@HttpCode()`, `@Can()`, mô tả Swagger. Một route gọi đúng một hàm service.
- **Service** lo nghiệp vụ, không biết gì về HTTP ngoài exception của Nest. Kiểm quyền theo chủ sở hữu ở đây, sau khi đã nạp bản ghi.
- **Repository** giữ mọi truy vấn của module. Đổi lỗi Prisma đã biết: `P2002` (trùng unique) thành `ConflictException`, `P2025` (không tìm thấy) thành `NotFoundException`. Không trả row Prisma ra ngoài.
- Job và processor của module: `<tên>.jobs.ts` (tên queue, tên job, schema payload, `jobId`, `attempts`, `backoff`) và `<tên>.processor.ts` (skill `add-queue-job`).

## 5. Quy ước dữ liệu

| Việc | Quy ước |
|---|---|
| ID | `String @id @default(uuid(7)) @db.Uuid`. Ra JSON là string. |
| Thời điểm | `DateTime @db.Timestamptz(3)`. `createdAt @default(now())`, `updatedAt @updatedAt`. Ra JSON là ISO 8601 UTC. |
| Ngày không giờ | `DateTime @db.Date`, ra JSON là `YYYY-MM-DD`. |
| Tiền | Hai cột: `<tên>Amount BigInt` (đơn vị nhỏ nhất) và `<tên>Currency String @db.Char(3)`. Ra JSON là `{ amount, currency }`, `amount` là number. Repository báo lỗi nếu số vượt `Number.MAX_SAFE_INTEGER`. |
| Tên bảng, cột | Model PascalCase số ít, field camelCase. Bảng và cột snake_case qua `@@map("products")` và `@map("created_at")`, để SQL thô dễ viết. |
| Chống ghi đè đồng thời | Cột `version Int @default(1)`. Cập nhật bằng `updateMany({ where: { id, version }, data: { ..., version: { increment: 1 } } })`. `count === 0` thì kiểm bản ghi còn không: không còn là 404, còn là 409 `conflict`. Đọc rồi sửa trong cùng transaction (trừ kho, số dư) thì khóa dòng bằng `SELECT ... FOR UPDATE` qua `$queryRaw`. |
| Xóa | Soft delete bằng `deletedAt DateTime?`. Repository luôn lọc `deletedAt: null`. Unique và index chỉ áp cho bản ghi chưa xóa thì khai trong schema bằng `where: { deletedAt: null }` (preview feature `partialIndexes`, đã bật trong generator), ví dụ `@@unique([sku], where: { deletedAt: null })`. |
| Audit log | Bảng `audit_logs` (`actorId`, `action`, `entityType`, `entityId`, `changes Json`, `createdAt`), ghi trong cùng transaction với thay đổi. |
| Phân trang cursor | Prisma `cursor: { id }`, `skip: 1`, `take: limit + 1`. `orderBy` là sort người dùng chọn, luôn thêm `id` cuối làm cột phụ để thứ tự không trùng. `nextCursor` là `id` mã hóa base64url, client không đọc nội dung. Có hàng thứ `limit + 1` thì còn trang sau. |
| Phân trang offset | Chỉ cho route `/admin/...`. `skip`, `take` và `count()` trong cùng `$transaction`. |
| Sort | `?sort=-createdAt,name`. Mỗi module khai báo danh sách field được sort trong `<tên>.schemas.ts`. Field lạ là 400 `validation_failed`. `src/common/sort.ts` đổi chuỗi thành `orderBy` của Prisma. |
| Filter | Mỗi bộ lọc là một query param có tên riêng, khai báo trong schema Zod của module. |
| Báo cáo | Trong `src/modules/reports/reports.repository.ts`. `$queryRaw` dạng tagged template (có tham số), gom nhóm `date_trunc('week', created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')`. |
| Log SQL | `PrismaService` dựng với `log: [{ emit: 'event', level: 'query' }]`. Test đếm số query qua `$on('query')`. Dev in câu SQL khi `PRISMA_LOG_QUERIES=true`. |

## 6. HTTP

- Prefix: `setGlobalPrefix('api/v1', { exclude: ['health', 'ready'] })`. Swagger ở `/docs`, chỉ bật khi `NODE_ENV` khác `production`.
- Validate: `StandardSchemaValidationPipe` toàn cục (đăng ký bằng `APP_PIPE` để e2e cũng có). Mỗi tham số khai báo `{ schema }` bằng Zod 4. Query string boolean dùng `z.stringbool()`. Pipe dựng với `exceptionFactory` ném `ValidationFailedException` (`src/common/validation.ts`): `field` là đường dẫn nối bằng dấu chấm (`items.0.name`), chuỗi rỗng khi lỗi nằm ở gốc giá trị.
- CORS: không bật. Web gọi API từ Next.js server, mobile không cần CORS.
- Request ID: middleware đọc `X-Request-Id` (chỉ nhận `^[\w.-]{1,128}$`), không có thì sinh UUID, gắn vào response header và `AsyncLocalStorage`. Middleware chạy trước guard nên cả 401, 403, 429 cũng có header. Logger (`ConsoleLogger` JSON) thêm `requestId` vào mọi dòng log. Body lỗi lấy `requestId` từ cùng chỗ.
- Log: `redact: ['password', 'authorization', 'accessToken', 'refreshToken']`. `redact` chỉ che field trong object, nên không bao giờ nối token hay mật khẩu vào chuỗi message.
- Đường dẫn ngoài `/api/v1` không có route (ví dụ `/`, hay `/docs` khi production): Nest chỉ gắn handler 404 và handler lỗi dưới global prefix, nên Express trả trang 404 HTML mặc định. Contract chỉ áp cho `/api/v1`.

### Đổi lỗi sang contract

`src/common/http-exception.filter.ts` là filter toàn cục duy nhất (`APP_FILTER`). Nó giữ header mà nơi ném lỗi đã đặt (`WWW-Authenticate`, `Retry-After`). Status chỉ có một `errorCode` thì filter tự đặt. 401 có nhiều `errorCode`, nên nơi ném lỗi phải đặt `errorCode`, ví dụ `new UnauthorizedException('Sai email hoặc mật khẩu', { errorCode: 'invalid_credentials' })` (option `errorCode` của Nest 12 đưa nó vào body của exception). Riêng `/health` và `/ready` dùng filter của controller, giữ nguyên 503 của terminus.

| Nguồn lỗi | Status | `errorCode` |
|---|---|---|
| Lỗi validate của `StandardSchemaValidationPipe` | 400 | `validation_failed`, kèm `fieldErrors` lấy từ danh sách issue |
| Body JSON không parse được | 400 | `validation_failed`, không có `fieldErrors` |
| Guard của `@nestjs/authentication`, không có credentials (gói đã gửi `errorCode: missing_credentials`) | 401 | `missing_credentials` |
| Access token không dùng được: hỏng, sai chữ ký, hết hạn, user đã bị xóa. `JwtBearerProvider` đổi `JwtError` thành `AuthenticationError` không có code; `JwtAuth` ném lại với `code: 'invalid_token'` | 401 | `invalid_token` |
| Sai email hoặc mật khẩu (`CredentialsService.verify()` trả `null`) | 401 | `invalid_credentials` |
| `RefreshTokenError`, theo field `reason`: không tồn tại hoặc đã thu hồi / hết hạn / dùng lại. Interceptor của gói đổi nó thành 401 không có `errorCode`, giữ lỗi gốc ở `cause`; filter đọc `cause.reason` | 401 | `refresh_token_invalid` / `refresh_token_expired` / `refresh_token_reused` |
| `AuthorizationError`, `ForbiddenException` | 403 | `forbidden` |
| `NotFoundException` | 404 | `not_found` |
| `ConflictException` | 409 | `conflict` |
| `ThrottlerException` | 429 | `rate_limited`. Thiếu header `Retry-After` (throttler có tên chỉ gửi `Retry-After-<tên>`) thì filter đặt từ giá trị đó. |
| Mọi lỗi khác, kể cả `HttpException` có status hoặc `errorCode` ngoài bảng (ví dụ 413 body quá lớn) | 500 | `internal_error`. Log stack kèm `requestId`, message trả về là câu chung. |

Gặp lỗi có status ngoài bảng contract (ví dụ 413 body quá lớn, 422 và 409 của `@nestjs/idempotency`, 503 và 504 của `@nestjs/resilience`): dừng và hỏi chủ repo trước khi thêm `errorCode`, vì đó là đổi contract.

## 7. Đăng nhập và phân quyền

- Chỉ bearer token, không dùng session cookie. `AuthenticationModule.forRoot({ accessToken: { key: JWT_SECRET, ttl: '15m' } })`. `JWT_SECRET` tối thiểu 32 byte, schema env kiểm độ dài. Lifetime của gói tính bằng mili giây hoặc chuỗi (`'15m'`), khác `@nestjs/jwt` tính bằng giây.
- `JwtAuth extends JwtBearerProvider<User>` (`src/modules/auth/jwt-auth.ts`), tự đăng ký bằng `AuthenticationRegistry.registerProvider()`: `validate()` nạp user từ database ở mọi request. Vai trò đọc từ bản ghi user, không đọc từ claim. Token không dùng được thì ném lại lỗi của gói với `code: 'invalid_token'` (mục 6).
- `CredentialsService.verify()` luôn gọi `PasswordHasher.verify(password, found?.passwordHash)` rồi mới quyết định, để email không tồn tại và sai mật khẩu tốn thời gian như nhau.
- `POST /auth/register`: hash rồi tạo user; trùng email (`P2002`) là 409 `conflict`; tạo xong thì `TokenService.issue()`, trả 201 cùng body với login.
- `POST /auth/login`, `POST /auth/refresh`: `@HttpCode(200)`. `TokenService.issue()` trả `{ accessToken, refreshToken, expiresIn }`, `expiresIn` tính bằng giây.
- `POST /auth/logout` (`@Public()`, refresh token trong body xác định phiên): `TokenService.revoke(refreshToken)`, thu hồi cả họ token của phiên đó, 204. `POST /auth/logout-all` (cần access token): `TokenService.revokeAll(userId)`, 204. Access token đã phát vẫn sống tới khi hết 15 phút.
- Store: `PrismaAuthenticationStore` ở `src/modules/auth/prisma-authentication.store.ts`, gọi `AuthenticationStorage.registerSource({ refreshTokens: this })` trong constructor. Các hàm: `getRefreshToken`, `saveRefreshToken`, `markRefreshTokenUsed` (một câu `UPDATE ... WHERE used_at IS NULL`, đếm số dòng), `revokeRefreshTokenFamily`, `isRefreshTokenFamilyRevoked`, `revokeUserRefreshTokens`. `saveRefreshToken` xóa trước token có `family_expires_at` đã qua cùng dấu thu hồi của họ đó. Chạy `authenticationStoreContract()` từ `@nestjs/authentication/testing` (có `concurrent: true`) trên PostgreSQL thật. OTP và Google cần thêm store `mfa`, `magicLinkCodes`, `sessions`, `oidcStates`, `handoffs`: thêm khi làm tới.
- Thứ tự import trong `AppModule`: `AuthenticationModule` trước `AuthorizationModule`. `ThrottlerGuard` đăng ký bằng `APP_GUARD` trong chính `AppModule`, nên chạy trước guard đăng nhập: token đoán bừa cũng bị đếm. Muốn giới hạn theo user thì thêm guard throttler trong module import sau `AuthenticationModule`.
- `@nestjs/authorization` chặn mọi route không khai báo: mỗi route có `@Can(Policy, 'ability')`, `@Can.Anyone()` hoặc `@Public()`. Kiểm theo vai trò bằng `@Can()` trên route. Kiểm theo chủ sở hữu trong service: nạp bản ghi rồi `authorize(ProductPolicy, 'update', user, product)`. Danh sách thì lọc trong truy vấn.
- Rate limit đăng nhập theo tài liệu auth (mục "Rate-limit sign-in"), option ở `src/common/throttler.ts`, đếm trong bộ nhớ tới giai đoạn 4:
  - `default`: theo IP, mọi route, 100 lần mỗi phút. `login` hạ xuống 30 lần mỗi 15 phút. `register` 10 lần mỗi giờ.
  - `account`: theo email cộng IP, 5 lần mỗi 15 phút, chỉ khi body có email. `register` bỏ throttler này.
  - Throttler `account` gửi header `Retry-After-account`; filter đặt thêm `Retry-After` (mục 6).
  - Đứng sau proxy mà không bật `trust proxy` thì mọi client chung IP của proxy.
- Test: `.overrideProvider(PasswordHasher).useValue(new PasswordHasher({ logN: 10 }))`. Giữ một e2e đăng nhập qua route thật. E2e tạo user bằng `UsersRepository` (trừ ca của `register`), mỗi test một email, để không chạm giới hạn của throttler.

## 8. Gói chính hãng của Nest

Đã đọc chương tương ứng trên `https://docs.nestjs.com` ngày 2026-12-22.

| Việc | Gói | Dùng với Prisma 7? | Phần tự viết, hoặc lý do không dùng |
|---|---|---|---|
| Đăng nhập | `@nestjs/authentication` | Được. Gói không gắn ORM. Mẫu store trong tài liệu là Drizzle và TypeORM, Prisma chỉ có mô tả. | Store refresh token bằng Prisma và chạy contract test (mục 7). Đổi lỗi sang `errorCode` của contract. |
| Phân quyền | `@nestjs/authorization` | Được, không gắn ORM. | Policy cho từng module. Kiểm chủ sở hữu trong service. |
| Env | `@nestjs/config` | Không liên quan. | `validationSchema` nhận schema Zod. Prisma CLI không đọc qua gói này: `prisma7.config.ts` tự nạp `.env` bằng `dotenv`. |
| OpenAPI | `@nestjs/swagger` | Không liên quan. | Zod 4.2 trở lên tự sinh schema cho `@Body({ schema })`. Tự mô tả response và lỗi của từng route. Route `/docs` không nằm trong document, thêm vào nếu cần. |
| Health check | `@nestjs/terminus` | `PrismaHealthIndicator` có sẵn (cần `@prisma/client`). Tài liệu không nói gì về driver adapter của bản 7. | Indicator Redis tự viết bằng `HealthIndicatorService` và lệnh `PING`, vì indicator có sẵn cho Redis cần `@nestjs/microservices`. `gracefulShutdownTimeoutMs` để `/health` trả 503 khi đang tắt. |
| Rate limit | `@nestjs/throttler` | Không liên quan. | Đếm trong bộ nhớ ở giai đoạn 2. Nhiều instance cần storage Redis: không có gói chính hãng, dùng `@nest-lab/throttler-storage-redis` mà tài liệu trỏ tới, cài ở giai đoạn 4. Bản 1.2.0 khai peer `@nestjs/common`, `@nestjs/core` tới `^11` (mục 13). |
| Cache | `@nestjs/cache-manager` | Không liên quan. | Store Redis qua `@keyv/redis`, `keyv`, `cacheable` theo tài liệu. TTL tính bằng mili giây. Xóa cache theo key cụ thể (`del`); tài liệu không có xóa theo pattern. Không dùng `CacheInterceptor` cho route trả dữ liệu riêng của từng user. |
| Lock | `@nestjs/locks` | Gói không có store sẵn. Tài liệu có mẫu Drizzle, TypeORM, Redis; Prisma chỉ có gợi ý `$queryRaw`. | `LockStore` Redis viết theo mẫu Lua trong tài liệu, chạy `lockStoreContract()` từ `@nestjs/locks/testing`. Redis phải bật persistence và `maxmemory-policy noeviction`. Dùng `Locks.withLock()` cho đoạn code chỉ một nơi được chạy cùng lúc. |
| Queue | `@nestjs/bullmq` | Không liên quan. | Worker tách tiến trình (`src/worker.ts`): tài liệu không có mẫu, tự viết (mục 10). |
| Cron | `@nestjs/schedule` | Không liên quan. | Không dùng. Job định kỳ dùng `upsertJobScheduler()` của BullMQ (mục 9). |
| Chống xử lý trùng | `@nestjs/idempotency` | Store tự viết. Tài liệu có mẫu Drizzle, TypeORM, Redis; Prisma chỉ có gợi ý. | Dùng cho `POST` tạo thanh toán (header `Idempotency-Key`). Viết store và chạy `idempotencyStoreContract()`. Mã lỗi của gói (`IDEMPOTENCY_KEY_IN_USE` 409, `IDEMPOTENCY_KEY_REUSED` 422, `IDEMPOTENCY_KEY_REQUIRED` 400) chưa có trong contract: hỏi chủ repo trước khi dùng. |
| Outbox | `@nestjs/outbox` | Được: `PostgresOutboxStore` với executor `fromPrisma`. Bảng nằm ở schema `nest_outbox`. | Đưa SQL từ `migrationSql()` vào một migration Prisma tạo bằng `--create-only`. Chỉ dùng khi phải ghi database và phát sự kiện trong cùng transaction (bắt buộc khi dùng `@nestjs/webhooks`). Relay chạy trong tiến trình, không qua BullMQ. |
| Webhook | `@nestjs/webhooks` | Được, qua outbox ở trên. | Nhận: `rawBody: true`, scheme có sẵn `standard`, `stripe`, `github`, hoặc lớp con `WebhookSignatureScheme`. VNPay và MoMo ký trên query string hoặc field trong body: nếu scheme tự viết không làm được thì verify trong `modules/payments`. |
| Email | `@nestjs/mail` | Không liên quan. | Transport SMTP hoặc Resend/Postmark/SendGrid/SES. Gửi trong processor BullMQ ở worker, không gửi trong request. Dev dùng `LogMailTransport`, test dùng `InMemoryMailTransport`. |
| File | `@nestjs/storage` | Không liên quan. | `S3Disk` (MinIO, R2, S3) và `LocalDisk`. Upload bằng `signedUpload()` (presigned PUT). Metadata file lưu bằng Prisma trong `modules/files`. |
| Sự kiện nội bộ | `@nestjs/event-emitter` | Không liên quan. | `@OnEvent` mặc định nuốt lỗi (`suppressErrors: true`). Chỉ dùng cho việc phụ trong tiến trình. Việc phải chạy chắc chắn thì đưa vào job BullMQ. |
| Realtime | `@nestjs/websockets` | Không liên quan. | Thêm `@nestjs/platform-socket.io`. Xác thực kết nối bằng `@nestjs/authentication`, room theo user. Nhiều instance cần `@socket.io/redis-adapter`. Đóng kết nối khi token hết hạn hoặc bị thu hồi: tài liệu không có, tự viết. SSE dùng `@Sse()` có sẵn trong `@nestjs/common`. |
| Gọi API ngoài | `@nestjs/resilience` | Không liên quan. | Decorator chỉ áp cho handler. Trong service dùng `ResilienceService` với policy có `timeout` và `retry`. |

## 9. Cron: chọn `upsertJobScheduler()` của BullMQ

Repo dùng đúng một cách: job scheduler của BullMQ. Không dùng `@nestjs/schedule`, không dùng option `repeat` của `Queue.add()` (BullMQ 6 đã bỏ).

Lý do:

- Repo đã có Redis và worker. Job định kỳ là job bình thường nên có sẵn `attempts`, `backoff`, giữ job lỗi để xem lại.
- `@nestjs/schedule` chạy mọi `@Cron()` trên mọi instance. Muốn chạy một nơi thì phải thêm `@nestjs/locks` và tự viết `LockStore`, và tick bị bỏ qua thì mất, không thử lại.
- `upsertJobScheduler(id, ...)` tạo mới hoặc cập nhật theo id, không sinh bản trùng. Mỗi tick là một job trong Redis và chỉ một worker lấy được.

Cách làm:

- Worker gọi `queue.upsertJobScheduler('<tên>', { pattern, tz: 'Asia/Ho_Chi_Minh' }, { name, data, opts: { attempts, backoff } })` trong `onApplicationBootstrap()` của processor. Pattern cron của BullMQ có trường giây ở đầu.
- Nhiều instance worker cùng gọi upsert lúc khởi động là an toàn. Mỗi tick vẫn chỉ chạy một lần.
- Job do scheduler sinh có id nội bộ, nên chống trùng theo kỳ trong database (unique theo `kỳ + loại báo cáo`), không theo `jobId`.
- Bỏ một lịch thì gọi `removeJobScheduler('<tên>')` trong cùng thay đổi. Xóa code không xóa lịch đã lưu trong Redis.
- Job kế tiếp chỉ được tạo khi job trước bắt đầu chạy, nên queue tồn đọng làm lịch chạy trễ. Lịch quan trọng thì đặt ở queue ít việc.

## 10. Queue và worker

- API chỉ đẩy job (`BullModule.registerQueue`, `@InjectQueue`). Processor chỉ được khai báo trong `src/worker.module.ts`, nên tiến trình API không bao giờ chạy job.
- `src/worker.ts` dựng `WorkerModule` bằng `createApplicationContext`, bật `enableShutdownHooks()` để worker đóng khi nhận `SIGTERM`.
- Payload là JSON chỉ chứa ID, validate bằng Zod ở đầu `process()`. Không đưa dữ liệu cá nhân hay token vào payload: Redis lưu nguyên văn.
- `jobId` theo công việc: `<tên-job>-<id>[-<kỳ>]`. Không có `:`, không toàn chữ số. Thêm job trùng `jobId` khi job cũ còn giữ trong Redis thì BullMQ bỏ qua. Job cũ đã bị xóa thì thêm lại được, nên processor vẫn phải an toàn khi chạy hai lần.
- Mỗi job đặt rõ `attempts` và `backoff` (`{ type: 'exponential', delay }`). Lỗi không nên thử lại (dữ liệu sai, bản ghi đã bị xóa) thì ném `UnrecoverableError`.
- Giữ job: `removeOnComplete: 1000`, `removeOnFail: 5000`. Xem job lỗi bằng `queue.getFailed()`, thử lại bằng `job.retry('failed', { resetAttemptsMade: true })`.
- Job cha con: `BullModule.registerFlowProducer()`. Không dùng option `deduplication` trên job trong flow.
- Redis cho BullMQ: bản 6.2 trở lên, `maxmemory-policy noeviction`, bật AOF.

## 11. Test

- Unit test: `src/**/*.spec.ts` đặt cạnh file nguồn, Vitest, mock repository bằng `vi.fn()`.
- E2e: `test/*.e2e-spec.ts`, Supertest trên `app.getHttpServer()`, app dựng từ `AppModule` và `configureApp(app)`. Database PostgreSQL thật tên `nest_kit_test`, URL lấy từ `TEST_DATABASE_URL` (thiếu thì test dừng với lỗi rõ ràng; tên database phải kết thúc bằng `_test`, vì e2e xóa dữ liệu). `vitest.config.e2e.ts` đặt `NODE_ENV=test`, `DATABASE_URL` bằng `TEST_DATABASE_URL` và một `JWT_SECRET` chỉ dùng cho test. Global setup chạy `prisma migrate deploy` một lần. Các file chạy tuần tự (`fileParallelism: false`), mỗi file dùng database thì xóa dữ liệu các bảng trong `beforeAll` bằng `truncateAllTables()` (`test/database.ts`).
- Contract test của store (`authenticationStoreContract`, `lockStoreContract`, `idempotencyStoreContract`) chạy như e2e, trên database hoặc Redis thật.
- Thời gian: inject clock hoặc độ trễ, không `sleep` trong test.

## 12. Phiên bản đã tra

Tra bằng `npm view <gói> dist-tags` ngày 2026-12-22. Cài theo major của stack. Bản đã cài ghi ở bảng thứ hai.

| Gói | Bản mới nhất | Ghi chú |
|---|---|---|
| Node (máy này) | 24.21.0 | Nest CLI 12 cần 24.15 trở lên ở nhánh 24. |
| npm (máy này) | 11.19.0 | |
| `@nestjs/core`, `@nestjs/cli` | 12.7.6, 12.1.0 | |
| `prisma`, `@prisma/client`, `@prisma/adapter-pg` | 7.10.1 | Tag `latest` của `prisma` là 8.0.1 (GA, tra lại ngày 2026-12-24). Luôn cài kèm `@7`. Prisma 7 hỗ trợ PostgreSQL 9.6 tới 18. |
| `zod` | 4.6.7 | Swagger cần 4.2 trở lên. |
| `bullmq`, `@nestjs/bullmq` | 6.9.0, 12.1.0 | |
| `vitest`, `supertest` | 5.1.2, 7.3.2 | |
| `@nestjs/authentication`, `@nestjs/authorization` | 1.1.0, 1.0.0 | Skill `nestjs-auth` viết trên 0.1.6 và 0.1.4. |
| `@nestjs/config`, `@nestjs/swagger`, `@nestjs/terminus`, `@nestjs/throttler` | 12.1.2, 12.2.0, 12.2.1, 6.8.0 | |
| `@nestjs/cache-manager`, `@nestjs/locks` | 12.0.6, 1.0.1 | |
| `@nestjs/idempotency`, `@nestjs/outbox`, `@nestjs/webhooks` | 1.0.1 | |
| `@nestjs/mail`, `@nestjs/storage`, `@nestjs/resilience` | 1.0.1, 1.0.0, 1.0.0 | |
| `@nestjs/event-emitter`, `@nestjs/websockets` | 12.0.4, 12.7.6 | |
| `@nest-lab/throttler-storage-redis` | 1.2.0 | Peer `@nestjs/common`, `@nestjs/core` tới `^11`; `@nestjs/throttler` `>=6`; `ioredis` `>=5`. |

### Đã cài

`npm ls --depth=0` ngày 2026-12-22, sau `nest new` và `npm install @nestjs/terminus`. Ngày 2026-12-24 gỡ `@nestjs/mau`; cài `@nestjs/config`, `zod`, `@nestjs/swagger`, Prisma 7 theo lệnh ở ROADMAP giai đoạn 2, và ba gói auth.

| Gói | Bản | Ghi chú |
|---|---|---|
| `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/testing` | 12.7.6 | |
| `@nestjs/cli`, `@nestjs/schematics` | 12.1.0 | |
| `@nestjs/terminus` | 12.2.1 | |
| `@nestjs/config` | 12.1.2 | |
| `zod` | 4.6.7 | |
| `@nestjs/swagger` | 12.2.0 | Kéo theo `swagger-ui-dist` 5.36.0 và `@scarf/scarf` 1.4.0; script `postinstall` của `@scarf/scarf` bị chặn (mục 14). |
| `prisma`, `@prisma/client`, `@prisma/adapter-pg` | 7.10.1 | npm 11 chặn mặc định install script của `prisma` và `@prisma/engines`; Prisma CLI tự tải schema engine lúc chạy lần đầu. `npm audit` báo 4 lỗi high từ CLI: `effect` 3.20.0 (ReDoS, qua `@prisma/config`) và `mysql2` 3.24.4 (SQL injection khi MySQL bật `NO_BACKSLASH_ESCAPES`). Bản sửa npm đưa ra là `prisma@8.0.1`: chờ chủ repo quyết. |
| `pg`, `@types/pg` | 8.23.1 | |
| `dotenv`, `tsx` | 18.0.10, 4.23.16 | `esbuild` của `tsx` chạy được dù npm chặn script `postinstall` của nó. |
| `@nestjs/authentication`, `@nestjs/authorization`, `@nestjs/throttler` | 1.1.0, 1.0.0, 6.8.0 | |
| `vitest`, `@vitest/coverage-v8` | 5.1.2 | |
| `vite` | 8.4.5 | `resolve.tsconfigPaths` trong `vitest.config.ts` cần Vite 8. |
| `supertest`, `@types/supertest` | 7.3.2, 7.2.1 | |
| `typescript` | 6.0.3 | Scaffold khai `^6.0.2`. `latest` là 7.1.2. |
| `oxlint`, `oxlint-tsgolint` | 1.99.0, 7.1.2000 | `npm run lint` chạy `--type-aware`. |
| `prettier` | 3.10.3 | |
| `rxjs`, `reflect-metadata` | 7.8.2, 0.2.2 | |
| `@types/node`, `@types/express`, `source-map-support` | 24.19.5, 5.0.6, 0.5.21 | |

## 13. Chưa kiểm chứng

Kiểm ở giai đoạn đầu tiên dùng tới, ghi kết quả vào bảng quyết định:

- `@nestjs/bullmq` tự đóng worker khi app context tắt.
- Prisma Migrate không báo drift với bảng của `@nestjs/outbox` ở schema `nest_outbox`.
- `@nest-lab/throttler-storage-redis` cài được với Nest 12: bản 1.2.0 khai peer tới `^11`. Trước khi cài, tra bản mới; chưa có bản khai Nest 12 thì hỏi chủ repo.

## 14. Bảng quyết định

| Quyết định | Lý do | Ngày |
|---|---|---|
| Prisma luôn khóa `@7` (`prisma`, `@prisma/client`, `@prisma/adapter-pg`). | Tag `latest` là Prisma 8 RC. | 2026-12-22 |
| Client Prisma sinh ở `src/generated/prisma`, không commit. | Theo chương Prisma của tài liệu Nest; nằm trong `src` nên `nest build` biên dịch cùng. | 2026-12-22 |
| Config Prisma tên `prisma7.config.ts`, nạp `.env` bằng `dotenv`. | Prisma từ 7.10 đặt tên này. Prisma CLI không tự đọc `.env`. | 2026-12-22 |
| Không chạy `prisma init`, `prisma dev`, `prisma init --db`. | `init` ghi `.env`. `dev` và `--db` là Prisma Postgres, repo dùng PostgreSQL thật. | 2026-12-22 |
| `nest new` thêm `--skip-skills`, chạy `--dry-run` trước. | Không có TTY thì CLI cài skill `all`, gồm `nestjs-data`. | 2026-12-22 |
| Giữ Express adapter. | Mặc định của scaffold, skill và tài liệu viết cho nó. | 2026-12-22 |
| Prefix `api/v1`. `/health`, `/ready`, `/docs` ở ngoài. | Contract chốt base path. Probe không nên phụ thuộc prefix. | 2026-12-22 |
| Một filter toàn cục đổi lỗi sang contract. Repository đổi lỗi Prisma sang exception của Nest. | `common` không cần biết Prisma. | 2026-12-22 |
| Request ID đặt bằng middleware, giữ trong `AsyncLocalStorage`. | Interceptor chạy sau guard nên 401, 429 không có header. Không dùng Observe để gắn request ID. | 2026-12-22 |
| Chỉ bearer token, refresh token lưu bằng Prisma. `logout-all` dùng `TokenService.revokeAll()`. | Web giữ token ở Next.js server, mobile giữ trong secure storage; API không cần session cookie. | 2026-12-22 |
| Cron bằng `upsertJobScheduler()` của BullMQ, không dùng `@nestjs/schedule`. | Mục 9. | 2026-12-22 |
| Worker là tiến trình riêng: `src/worker.ts` và `src/worker.module.ts`. | Job nặng không chặn request. Tài liệu `@nestjs/bullmq` không có mẫu nên thêm `worker.module.ts`. | 2026-12-22 |
| Health check ở `src/infra/health/`. | Cần cả Prisma và Redis; không thuộc module tính năng nào. | 2026-12-22 |
| Email gửi trong job BullMQ. Outbox chỉ dùng khi phải phát sự kiện cùng transaction. | Theo ROADMAP giai đoạn 4. Tài liệu `@nestjs/mail` gợi ý outbox, nhưng outbox cần thêm bảng và relay. | 2026-12-22 |
| Distributed lock bằng `@nestjs/locks` với `LockStore` Redis tự viết. | Gói không có store sẵn; Redis đã có trong stack. | 2026-12-22 |
| ID là UUIDv7 dạng string. Tiền là `BigInt` theo đơn vị nhỏ nhất. Bảng và cột snake_case. | Contract: ID là string, tiền là số nguyên. UUIDv7 tăng theo thời gian nên index gọn. | 2026-12-22 |
| Phân trang cursor bằng `cursor: { id }` của Prisma, `id` luôn là cột sort cuối. | Cách đơn giản nhất cho thứ tự không trùng với mọi sort. | 2026-12-22 |
| Soft delete lọc tường minh trong repository. | Prisma 7 bỏ middleware; lọc tường minh dễ thấy khi đọc code. | 2026-12-22 |
| E2e chạy tuần tự trên một database test thật. | Đơn giản hơn mỗi file một database; vẫn là database thật. | 2026-12-22 |
| Không bật CORS. | Trình duyệt không gọi thẳng API. | 2026-12-22 |
| Không bật `@nestjs/observe`. | Gửi dữ liệu ra dịch vụ ngoài. | 2026-12-22 |
| Seed chạy bằng `tsx`. | Seed không dùng DI nên không cần metadata của decorator. | 2026-12-22 |
| PostgreSQL và Redis cho dev chạy bằng Docker Desktop qua `compose.yaml`: image chính thức, khóa major, Redis `noeviction` và bật AOF. | Máy có Docker 29.8 và WSL 2, chưa có `psql`, `redis-cli`. Chủ repo duyệt. | 2026-12-22 |
| Contract lên v2: `PATCH` gửi `version` trong body, `version` cũ là 409 `conflict`; `expiresIn` tính bằng giây; dạng `user`. | Chủ repo duyệt. `web-kit`, `flutter-kit` chép bản mới. | 2026-12-22 |
| Storage Redis cho throttler: `@nest-lab/throttler-storage-redis`. | Không có gói chính hãng; tài liệu Nest trỏ tới gói này. Chủ repo duyệt. | 2026-12-22 |
| Xóa `AppController`, `AppService` và hai test mẫu của scaffold. | Không có trong cây đích. `GET /health` là route đầu tiên. | 2026-12-22 |
| `.gitignore` viết tay: `.env`, `.env.*` (trừ `.env.example`), `node_modules/`, `dist/`, `src/generated/`. | `nest new --skip-git` không sinh `.gitignore`. | 2026-12-22 |
| Gỡ `@nestjs/mau` và script `deploy`. | Repo không deploy lên Mau. Gói kéo theo 5 lỗ hổng `npm audit` (2 high); gỡ xong `npm audit` báo 0. Chủ repo duyệt. | 2026-12-24 |
| PostgreSQL dev khóa `postgres:18`, cổng `127.0.0.1:5434`. User, mật khẩu, database là `nest_kit`, chỉ dùng khi dev. | Tài liệu Prisma ORM 7 hỗ trợ PostgreSQL tới 18; bản 19 đã GA ngày 2026-11-19 nhưng chưa có trong danh sách. Máy chủ repo có container khác ở 5432 và 5433. | 2026-12-24 |
| `fieldErrors` dựng từ `exceptionFactory` của `StandardSchemaValidationPipe`, ném `ValidationFailedException`. | Đã kiểm `@nestjs/common` 12.7.6 (mục 13 cũ): exception mặc định là `BadRequestException` chỉ giữ mảng chuỗi `"path: message"`, không giữ issue. | 2026-12-24 |
| `/health`, `/ready` giữ nguyên 503 và body của terminus, bằng filter đặt trên `HealthController`. | Probe nằm ngoài `/api/v1`. Filter toàn cục sẽ đổi 503 thành 500 `internal_error`, vì 503 chưa có trong contract. | 2026-12-24 |
| `gracefulShutdownTimeoutMs` là 5000 khi production, 0 khi dev và test. | Terminus chỉ chờ khi nhận `SIGTERM`. `start:dev` trên macOS, Linux dừng bản cũ bằng `SIGTERM` (Windows dùng `taskkill`), nên chờ khi dev làm mỗi lần reload chậm 5 giây. | 2026-12-24 |
| Logger là `AppLogger` kế thừa `ConsoleLogger`, ghi đè `getJsonLogObject()` để thêm `requestId`. JSON ở mọi môi trường. | `ConsoleLogger` không có option thêm field vào mọi dòng. Một định dạng log cho dev và production. | 2026-12-24 |
| `HttpException` có status hoặc `errorCode` ngoài bảng contract trả 500 `internal_error` và được log. | Dòng "Mọi lỗi khác" của bảng mục 6. Thêm `errorCode` là đổi contract. | 2026-12-24 |
| `PrismaHealthIndicator` của terminus dùng được cho `/ready`. | Đã kiểm với Prisma 7.10.1 và `PrismaPg` (mục 13 cũ): `$runCommandRaw` báo lỗi của client SQL, indicator chuyển sang `SELECT 1`; `/ready` trả `database: up`. | 2026-12-24 |
| `prisma7.config.ts` đọc `process.env.DATABASE_URL`, không dùng `env()` của `prisma/config`. | `env()` ném lỗi khi thiếu biến, kể cả với `prisma generate` (tài liệu config của Prisma 7). Lệnh migrate thiếu URL vẫn báo lỗi. | 2026-12-24 |
| Script `postinstall: prisma generate`. | Client sinh ra không commit; bản clone mới cần client trước khi build và test. Tài liệu Prisma 7 gợi ý chạy ở `postinstall` hoặc trước build. | 2026-12-24 |
| Generator `prisma-client` với `moduleFormat = "esm"`, `importFileExtension = "js"`. | Project ESM, `moduleResolution: nodenext`: import tương đối cần đuôi `.js`. | 2026-12-24 |
| `refresh_tokens.id`, `family_id`, `user_id` là text, không có khóa ngoại tới `users`. Họ token đã thu hồi nằm ở bảng `revoked_refresh_token_families`. | `id` là SHA-256 của token. `authenticationStoreContract()` dùng `userId` dạng `user-<uuid>` không có user thật. Thu hồi phải phủ cả token lưu sau đó, nên không đánh dấu trên từng dòng token. | 2026-12-24 |
| E2e: `test/global-setup.ts` chạy `prisma migrate deploy`; `vitest.config.e2e.ts` đặt `process.env.DATABASE_URL` bằng `TEST_DATABASE_URL`. | Lệnh con của Vitest dùng database test; `dotenv` không ghi đè biến đã có, nên `DATABASE_URL` của `.env` không được dùng. | 2026-12-24 |
| Không duyệt install script của `prisma`, `@prisma/engines`, `esbuild`. | npm 11 chặn mặc định; CLI vẫn chạy (schema engine tải lúc chạy lần đầu, `esbuild` có binary qua optional dependency). | 2026-12-24 |
| `RefreshTokenError.reason` là `invalid`, `expired` hoặc `reused`; filter đặt `refresh_token_<reason>`. Họ token đã thu hồi trả `invalid`. | Đã kiểm `@nestjs/authentication` 1.1.0 (mục 13 cũ): kiểu `RefreshTokenFailure`; interceptor của gói đổi lỗi thành 401 không có `errorCode`, giữ lỗi gốc ở `cause`. E2e phủ cả ba ca. | 2026-12-24 |
| `@default(uuid(7))` với cột `@db.Uuid` chạy trên Prisma 7.10.1. | E2e `register` kiểm `id` là UUIDv7 (mục 13 cũ). | 2026-12-24 |
| `JwtAuth.authenticate()` ném lại lỗi của `JwtBearerProvider` với `code: 'invalid_token'`. | Bản 1.1.0 đổi `JwtError` thành `AuthenticationError` không có code, chỉ ghi `error="invalid_token"` trong `WWW-Authenticate`. Contract cần `errorCode`. | 2026-12-24 |
| `ThrottlerGuard` ở `AppModule`, chạy trước guard đăng nhập; throttler `default` theo IP và `account` theo email cộng IP. | Theo mục "Rate-limit sign-in" của tài liệu auth. Hai throttler không cần user, và token đoán bừa cũng bị đếm. Thay cho ghi chú cũ ở mục 7 (đặt throttler sau `AuthenticationModule` để đếm theo user). | 2026-12-24 |
| `saveRefreshToken()` xóa token có `family_expires_at` đã qua cùng dấu thu hồi của họ đó. Index `refresh_tokens(family_expires_at)`, migration `refresh_token_family_expiry_index`. | Interface `RefreshTokenStore` gợi ý chỗ này để bảng không lớn mãi. Token lưu sau của họ đó cũng đã quá hạn, nên dấu thu hồi không còn cần. Thời điểm lấy từ `record.createdAt`, đồng hồ của `TokenService`. | 2026-12-24 |
| Cột `claims` ghi và đọc qua `z.record(z.string(), z.json())`. | `Record<string, unknown>` của gói không gán được cho kiểu `Json` của Prisma; parse ở ranh giới thay cho ép kiểu. | 2026-12-24 |
| Mật khẩu 8 tới 128 ký tự, chỉ kiểm lúc đăng ký. Email đổi sang chữ thường bằng `z.email().toLowerCase()`; có khoảng trắng hai đầu là 400. | Tài liệu auth: luật mật khẩu kiểm lúc đăng ký để mật khẩu đặt theo luật cũ vẫn đăng nhập được. `PasswordHasher` tự từ chối mật khẩu rỗng và dài quá 4 KiB. | 2026-12-24 |
| Refresh token theo mặc định của gói: một token sống 30 ngày, một họ tối đa 90 ngày. | Chưa có yêu cầu khác. Đổi bằng option `refreshToken` của `AuthenticationModule`. | 2026-12-24 |
| Swagger: body lấy từ schema Zod của `@Body({ schema })`, response bằng option `standardSchema`; lỗi khai báo bằng `ApiErrorResponse(status, ...errorCodes)` trong `src/common/swagger.ts`. | `@nestjs/swagger` 12.2 đọc schema của tham số, đổi schema Zod sang OpenAPI 3.0. Mỗi route liệt kê `errorCode` nó trả, cùng một body lỗi. | 2026-12-24 |
| Partial index khai trong `prisma/schema.prisma` bằng `where: { deletedAt: null }`, preview feature `partialIndexes`. | Prisma 7.10.1 có sẵn feature này: migration sinh `CREATE UNIQUE INDEX "products_sku_key" ON "products"("sku") WHERE ("deleted_at" IS NULL)`, `migrate dev` sau đó không thấy khác biệt (migration kiểm tra rỗng), `migrate status` báo up to date. Index viết tay trong SQL thì schema không biết tới. Thay cho cách `--create-only` ghi ở mục 5 trước đây. | 2026-12-24 |
| Chặn script `postinstall` của `@scarf/scarf`: `"allowScripts": { "@scarf/scarf": false }` trong `package.json`. | Gói đi theo `swagger-ui-dist` của `@nestjs/swagger`; script gửi thống kê lượt cài ra dịch vụ ngoài. npm 11 đã chặn mặc định, ghi `false` để rõ ý và hết cảnh báo khi cài. | 2026-12-24 |
