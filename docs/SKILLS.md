# Skill trong repo

Skill ngoài được cài ngày 2026-12-22 bằng `skills@1.12.2`, chép vào `.claude/skills/`. Phiên bản từng skill nằm trong `skills-lock.json`.

Cài lại đúng bộ này (chạy nguyên văn, mỗi lệnh một lần):

```bash
npx -y skills@1.12.2 add nestjs/agent-skills --skill nestjs nestjs-feature nestjs-auth nestjs-testing nestjs-production -a claude-code -y
npx -y skills@1.12.2 add prisma/skills --skill prisma-cli prisma-client-api prisma-upgrade-v7 -a claude-code -y
```

Kiểm tra: `npx -y skills@1.12.2 list` phải liệt kê đủ 8 skill ở mục 1. Skill không hiện trong phiên đang mở thì gõ `/reload-skills`.

Skill là tài liệu tham khảo. Chỗ nào skill nói khác `CLAUDE.md` hoặc `docs/` thì theo repo, xem mục 3.

## 1. Skill cài ngoài

| Skill | Nguồn | Commit | Dùng khi nào |
|---|---|---|---|
| `nestjs` | `nestjs/agent-skills` | `5e70f0b0b142d79a3da6004b0e6fd09fb8c260d9` | Khởi tạo project, tìm chương tài liệu Nest (`https://docs.nestjs.com/llms.txt`), các lỗi agent hay mắc trong app Nest. |
| `nestjs-feature` | `nestjs/agent-skills` | `5e70f0b0b142d79a3da6004b0e6fd09fb8c260d9` | Thêm hoặc sửa endpoint: module, controller, service, validate bằng Zod, status code, body lỗi, request ID, SSE. Skill `add-module` gọi tới nó. |
| `nestjs-auth` | `nestjs/agent-skills` | `5e70f0b0b142d79a3da6004b0e6fd09fb8c260d9` | Đăng nhập, token, phân quyền với `@nestjs/authentication` và `@nestjs/authorization`. |
| `nestjs-testing` | `nestjs/agent-skills` | `5e70f0b0b142d79a3da6004b0e6fd09fb8c260d9` | Viết, chạy, sửa unit test và e2e test (Vitest, Supertest, `Test.createTestingModule`). |
| `nestjs-production` | `nestjs/agent-skills` | `5e70f0b0b142d79a3da6004b0e6fd09fb8c260d9` | Env, log JSON, health check, rate limit, OpenAPI, tắt an toàn, lưu ý cho BullMQ và cron. |
| `prisma-cli` | `prisma/skills` | `92986ad575a33dfb0ed511d7d8a388598d34e2c0` | Lệnh `prisma generate`, `migrate dev`, `migrate deploy`, `db seed`, `validate`, `format` của bản 7. |
| `prisma-client-api` | `prisma/skills` | `92986ad575a33dfb0ed511d7d8a388598d34e2c0` | Viết truy vấn Prisma Client: CRUD, filter, relation, transaction, SQL thô. Skill `add-query` gọi tới nó. |
| `prisma-upgrade-v7` | `prisma/skills` | `92986ad575a33dfb0ed511d7d8a388598d34e2c0` | Chỉ để tra generator `prisma-client`, driver adapter, file config và cách nạp env của bản 7. Không dùng làm quy trình nâng cấp. |

Ghi chú an toàn: lúc cài, Snyk chấm `nestjs`, `nestjs-auth`, `nestjs-production` mức Critical và `nestjs-testing` mức High. Đã đọc toàn bộ `SKILL.md`: 8 skill chỉ gồm file markdown, không có script. Phần rủi ro là các hướng dẫn chạy `npx @nestjs/observe link`, thêm MCP server của Observe và cài gói không khóa phiên bản. Repo này không làm các việc đó (mục 3).

## 2. Skill riêng của repo

| Skill | Dùng khi nào |
|---|---|
| `add-module` | Thêm module hoặc endpoint trong `src/modules/`. |
| `add-query` | Đổi `prisma/schema.prisma`, viết truy vấn, transaction hoặc báo cáo. |
| `add-queue-job` | Thêm việc chạy nền, job trễ hoặc job định kỳ. |
| `debug-with-evidence` | Có bug, test đỏ, lỗi build hoặc hành vi khác mong đợi. |

## 3. Xung đột giữa skill, `AGENTS.md` và repo

`AGENTS.md` do `nest new` sinh ở giai đoạn 1 và được nạp qua dòng `@AGENTS.md` đầu `CLAUDE.md`, nên các dòng của nó cũng nằm trong bảng này.

| Nguồn | Nguồn nói | Repo theo |
|---|---|---|
| `nestjs` | Gợi ý `@nestjs/drizzle`, `@nestjs/typeorm` và skill `nestjs-data` cho database. | Prisma 7, theo chương `https://docs.nestjs.com/data/prisma.md`. `nestjs-data` không cài. |
| `nestjs-auth` | Store lưu session và refresh token trong tài liệu Nest ("Keep sessions and tokens in your database") viết bằng Drizzle, có bản TypeORM. | Tự viết store bằng Prisma ở `src/modules/auth/prisma-authentication.store.ts`, chạy bộ contract test `authenticationStoreContract()` từ `@nestjs/authentication/testing` trên PostgreSQL thật. |
| `nestjs-production` | Giới thiệu `@nestjs/observe` (gửi dữ liệu ra dịch vụ ngoài), nhắc người dùng chạy `npx @nestjs/observe link`, thêm MCP server của Observe, dùng "production rules" trên dashboard. | Không bật Observe, không nhắc link, không thêm MCP. `nest new` chạy với `--no-observe`. |
| `prisma-upgrade-v7` | Hướng dẫn nâng cấp từ Prisma 6: đổi `prisma-client-js`, Accelerate, MongoDB. | Chỉ dùng làm tài liệu về generator `prisma-client`, driver adapter `@prisma/adapter-pg` và file config của bản 7. Bỏ qua các bước nâng cấp. |
| `nestjs` | Khởi tạo bằng `npx @nestjs/cli new . --skip-git --package-manager npm`. | Lệnh này không hỏi gì khi không có TTY: mặc định bật Observe và cài skill `all` (ghi `.agents/skills` và `.claude/skills`, có `nestjs-data`). Repo thêm `--no-observe --skip-skills` và chạy `--dry-run` trước (`docs/ROADMAP.md`, giai đoạn 1). |
| `nestjs-auth` | Mẫu code "checked" trên `@nestjs/authentication` 0.1.6 và `@nestjs/authorization` 0.1.4. | npm ngày 2026-12-22 có `@nestjs/authentication` 1.1.0 và `@nestjs/authorization` 1.0.0. Đọc chương tài liệu và type của bản đã cài trước khi chép mẫu. |
| `nestjs-auth` | Route mẫu `/auth/token`, `/auth/token/refresh`, `/auth/token/revoke`. Đăng xuất mọi nơi bằng `SignInService.signOutEverywhere()` (dành cho session cookie). | Route theo `docs/API_CONTRACT.md`. API chỉ dùng bearer token, nên `POST /auth/logout` gọi `TokenService.revoke()` và `POST /auth/logout-all` gọi `TokenService.revokeAll(userId)`. |
| `nestjs-auth`, `nestjs-feature` | Body lỗi của gói: `{ statusCode, message, errorCode? }`. Chỉ thiếu credentials mới có `errorCode` (`missing_credentials`). JWT sai và refresh token lỗi không có `errorCode`. | Một filter toàn cục `src/common/http-exception.filter.ts` đổi mọi lỗi sang body và `errorCode` của contract. `JwtAuth` đặt `code: 'invalid_token'` cho JWT sai; filter đổi refresh token lỗi theo `reason`. Bảng đổi nằm trong `docs/ARCHITECTURE.md` mục 6. |
| `nestjs-feature` | Filter mẫu trả `{ code, detail }`. Ví dụ dùng id số (`z.coerce.number()`, `ParseIntPipe`). | Body lỗi theo contract. ID là string (UUID), validate bằng `z.uuid()`. |
| `nestjs-feature` | Muốn đọc bảng của feature khác thì đăng ký repository của nó trong module mình (`TypeOrmModule.forFeature`, import bảng Drizzle). | Module này cần module kia thì import module đó và dùng provider nó export. |
| `nestjs-feature` | Ví dụ versioning `enableVersioning({ type: VersioningType.URI })`. | Một phiên bản: `setGlobalPrefix('api/v1')`. `/health`, `/ready`, `/docs` nằm ngoài prefix. |
| `nestjs-production` | Ví dụ `jobId` dạng `welcome-email:${userId}`. | BullMQ không cho `:` trong `jobId` và không cho id toàn chữ số. Dùng `welcome-email-${userId}`. |
| `nestjs-production` | Throttler có tên gửi header `Retry-After-<tên>`. Tài liệu auth gợi ý throttler tên `account` cho đăng nhập. | Contract cần đúng header `Retry-After`. Filter đặt `Retry-After` khi lỗi 429 chưa có header đó. |
| `nestjs-production` | `@Cron()` của `@nestjs/schedule`, chạy một instance bằng `@nestjs/locks`. | Job định kỳ dùng `upsertJobScheduler()` của BullMQ, chạy trong worker. Lý do ở `docs/ARCHITECTURE.md`, mục Cron. |
| `nestjs-production` | `NodeAdapter` của `@nestjs/platform-node` cho throughput. Hướng dẫn Docker, load balancer, deploy. | Giữ Express adapter của scaffold. Dockerfile, CI/CD, deploy nằm ngoài phạm vi. |
| `nestjs-production` | Health check mẫu ping database qua Drizzle. | `/ready` dùng `PrismaHealthIndicator` của `@nestjs/terminus` và indicator Redis tự viết. |
| `nestjs-testing` | Mỗi file test một database riêng (file SQLite tạm, PGlite, schema riêng). | E2e chạy tuần tự trên một database PostgreSQL thật dành cho test (`nest_kit_test`), xóa dữ liệu trước mỗi file. |
| `nestjs`, `nestjs-testing` | Task không nói cách test thì test tập trung, tránh bộ e2e rộng. | Mỗi module bắt buộc có e2e gồm ca đúng, 400, 401, 403, 404 (`CLAUDE.md`, mục Thế nào là xong). |
| `prisma-cli` | Chưa có database hoặc cần sửa kết nối thì theo `prisma-orm-setup`. Gợi ý `prisma init --db` và `prisma dev` (Prisma Postgres). | `prisma-orm-setup` không cài, không theo link đó. Không dùng `prisma dev` hay `--db`. PostgreSQL chạy theo cách chủ repo chốt. |
| `prisma-cli` | `prisma init` tạo schema, file config và ghi `.env`. | Không chạy `prisma init`, vì agent không được ghi `.env`. Tự viết `prisma/schema.prisma` và `prisma7.config.ts`. Chủ repo tự tạo `.env` từ `.env.example`. |
| `prisma-cli`, `prisma-upgrade-v7` | File config tên `prisma.config.ts`. | Prisma từ 7.10 đặt tên `prisma7.config.ts`. Cả hai tên đều được nhận, có cả hai thì CLI đọc `prisma7.config.ts`. Repo dùng `prisma7.config.ts`. |
| `prisma-cli`, `prisma-upgrade-v7` | Seed chạy bằng `tsx prisma/seed.ts`. `nestjs` thì nói không chạy app bằng `tsx` vì mất metadata của decorator. | `tsx` chỉ dùng cho `prisma/seed.ts`, vì seed không dùng dependency injection. App và worker luôn chạy qua Nest CLI hoặc `node dist/...`. |
| `prisma-upgrade-v7` | Lệnh cài không khóa phiên bản (`npm install @prisma/adapter-pg pg`). Ghi bản ổn định mới nhất là 7.6.0. | Luôn khóa `@7` cho `prisma`, `@prisma/client`, `@prisma/adapter-pg`. Bản 7 mới nhất ngày 2026-12-22 là 7.10.1. |
| `prisma-upgrade-v7` | tsconfig mẫu dùng `"moduleResolution": "bundler"`. | Giữ tsconfig do `nest new` sinh ra. |
| `prisma-client-api` | Ví dụ import client từ `../generated/client`, id số. | Client sinh ở `src/generated/prisma`, import `.../generated/prisma/client.js`. Chỉ `src/infra/prisma/` và file `*.repository.ts` được import từ đó. |
| `AGENTS.md` | Gói database gợi ý: `@nestjs/typeorm`, `@nestjs/drizzle`, `@nestjs/mongoose`, `@nestjs/sequelize`. | Prisma 7, theo chương `https://docs.nestjs.com/data/prisma.md`. |
| `AGENTS.md` | `NodeAdapter` của `@nestjs/platform-node` là adapter HTTP nhanh nhất. | Giữ Express adapter. |
| `AGENTS.md` | Mục "Production data: NestJS Observe": chạy `npx @nestjs/observe link`, thêm MCP server của Observe, làm việc từ dữ liệu trên Observe. | Bỏ qua cả mục: không bật Observe, không chạy `link`, không thêm MCP. |
| `AGENTS.md` | `AppController` và `AppService` là mẫu của project. | Đã xóa ở giai đoạn 1. `GET /health` ở `src/infra/health/` thay chỗ. |
| `AGENTS.md` | Task không nói cách test thì test tập trung, không thêm e2e rộng. | Mỗi module bắt buộc có e2e gồm ca đúng, 400, 401, 403, 404. |

## 4. Cố ý không cài

| Skill hoặc lệnh | Lý do |
|---|---|
| `nestjs-data` | Dạy Drizzle và TypeORM, trái với Prisma. |
| `prisma-orm-setup` | Mặc định cài Prisma 8 cho project mới. |
| `prisma-postgres-setup`, `prisma-compute` | Dịch vụ hosting riêng của Prisma, không dùng. |
| `npx @nestjs/skills add --agent all` | `AGENTS.md` của Nest có gợi ý, nhưng lệnh này cài lại `nestjs-data`. |
| `nest new` không có `--skip-skills` | Khi không có TTY, CLI mặc định cài skill `all`, gồm `nestjs-data`. |
