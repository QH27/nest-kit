@AGENTS.md

# nest-kit

## Repo này là gì

Kho mẫu NestJS cá nhân: mỗi module trong `src/modules/` là một việc backend hay gặp, chạy được; project mới clone về rồi xóa module không dùng. Repo này giữ bản gốc của API contract (`docs/API_CONTRACT.md`) mà `web-kit` và `flutter-kit` theo.

## Stack

| Phần | Chọn |
|---|---|
| Runtime | Node 24, npm |
| Framework | NestJS 12, ESM, Express adapter |
| Validate | Zod 4 qua `StandardSchemaValidationPipe` |
| Database | PostgreSQL + Prisma 7 (`prisma@7`, `@prisma/client@7`, `@prisma/adapter-pg@7`) |
| Cache, lock, queue | Redis, BullMQ 6 qua `@nestjs/bullmq` |
| Đăng nhập | `@nestjs/authentication`, `@nestjs/authorization` |
| Test | Vitest 5, Supertest |

Bản cụ thể đã tra trên npm: `docs/ARCHITECTURE.md` mục 12. Không đổi stack; thấy lý do mạnh để đổi thì hỏi chủ repo.

## Tài liệu

| File | Đọc khi |
|---|---|
| `docs/ROADMAP.md` | Đầu mỗi phiên: đang ở giai đoạn nào, việc tiếp theo, điều kiện xong. |
| `docs/SCOPE.md` | Chọn việc; tick khi xong. |
| `docs/ARCHITECTURE.md` | Trước khi tạo file, thêm gói hay viết truy vấn: thư mục, chiều phụ thuộc, quy ước dữ liệu, bảng đổi lỗi, bảng gói Nest, cron, queue, bảng quyết định. |
| `docs/API_CONTRACT.md` | Viết hoặc kiểm bất kỳ response, lỗi, route nào. |
| `docs/SKILLS.md` | Trước khi làm theo một skill hay `AGENTS.md`: chỗ chúng nói khác repo. |

Skill riêng ở `.claude/skills/`: `add-module`, `add-query`, `add-queue-job`, `debug-with-evidence`. 8 skill ngoài liệt kê trong `docs/SKILLS.md`.

Trạng thái: giai đoạn 2 đã duyệt, đang làm giai đoạn 3 (CRUD mẫu). Không tự sang giai đoạn kế tiếp khi chủ repo chưa duyệt.

## Lệnh

Đã kiểm chứng:

- `npm run build`: biên dịch vào `dist/`.
- `npm run lint`: oxlint có kiểm type, cho `src/` và `test/`.
- `npm test`: unit test (`src/**/*.spec.ts`).
- `TEST_DATABASE_URL=postgresql://nest_kit:nest_kit@localhost:5434/nest_kit_test npm run test:e2e`: e2e (`test/*.e2e-spec.ts`). Thiếu `TEST_DATABASE_URL`, hoặc tên database không kết thúc bằng `_test`, thì dừng ngay.
- `npx vitest run <file> -t "<tên test>"`: chạy một test (e2e thêm `--config ./vitest.config.e2e.ts`).
- `npm run start:dev`: chạy API, chế độ watch, cổng `PORT` (mặc định 3000).
- `npm run start:prod`: chạy bản đã build (`node dist/main`).
- `docker compose up -d --wait`: chạy PostgreSQL 18 cho dev ở `127.0.0.1:5434`, có sẵn database `nest_kit` và `nest_kit_test`.
- `npx prisma generate`: sinh lại client vào `src/generated/prisma`. `npm install` tự chạy lệnh này (`postinstall`); không cần `DATABASE_URL`. `migrate dev` của Prisma 7 không tự chạy nó: đổi schema xong thì chạy lại.
- `DATABASE_URL=postgresql://nest_kit:nest_kit@localhost:5434/nest_kit npx prisma migrate dev --name <tên>`: tạo và áp migration ở máy dev. Agent truyền `DATABASE_URL` trong lệnh, không đọc `.env`.
- `DATABASE_URL=... npx prisma migrate dev --name <tên> --create-only`: tạo migration mà chưa áp, để đọc hoặc sửa SQL; chạy lại `migrate dev` (không cần `--name`) để áp. Schema không đổi thì lệnh này vẫn tạo một migration rỗng: xóa nó đi.
- `DATABASE_URL=... npx prisma migrate status`: liệt kê migration chưa áp. Xong việc phải báo `Database schema is up to date!`.
- `npx prisma migrate deploy`: áp migration đã có. E2e tự chạy lệnh này trên database test (`test/global-setup.ts`).
- `npx -y skills@1.12.2 list`: liệt kê skill cài ngoài.

Chưa kiểm chứng (script chưa có hoặc chưa dùng tới):

- `npm run start:worker`: chạy worker (script tạo ở giai đoạn 4).
- `npx prisma db seed`: chạy `prisma/seed.ts`.

Chưa `npm install` thì không chạy `npx prisma ...`: npx sẽ tải bản `latest` là Prisma 8. Lệnh Prisma làm mất dữ liệu (`migrate reset`, `db push --force-reset`, `db push --accept-data-loss`) phải hỏi chủ repo ngay trước khi chạy.

Chạy server ở nền thì ghi PID và dừng theo PID. Không dừng tiến trình theo tên. Trên Windows, `npm` chạy `node` ở tiến trình con: dừng cả cây bằng `taskkill /PID <pid> /T /F`.

## Cấu trúc và đặt tên

```text
prisma/            schema.prisma, migrations/, seed.ts
src/
  main.ts          API        worker.ts, worker.module.ts   tiến trình queue
  app.module.ts
  config/          schema Zod cho env
  common/          filter lỗi, request ID, phân trang, sort, kiểu dùng chung
  infra/           prisma/ redis/ queue/ storage/ mail/ health/
  modules/<tên>/   một tính năng; mẫu chuẩn là src/modules/products
  generated/prisma Prisma Client sinh ra, không commit
test/              e2e
```

Chiều phụ thuộc: `modules` → `infra` → `config`. `common` không import từ `modules`. Module này cần module kia thì dùng qua provider được export. Controller chỉ lo HTTP, service lo nghiệp vụ, truy vấn nằm trong repository của module.

Đặt tên:

- File kebab-case theo vai trò: `products.module.ts`, `products.controller.ts`, `products.service.ts`, `products.repository.ts`, `products.schemas.ts`, `products.policy.ts`. Module có job thêm `<tên>.jobs.ts`, `<tên>.processor.ts`.
- Unit test cạnh file nguồn: `products.service.spec.ts`. E2e: `test/products.e2e-spec.ts`.
- Class PascalCase có hậu tố vai trò: `ProductsService`, `ProductPolicy`. Schema Zod camelCase hậu tố `Schema` (`createProductSchema`), kiểu suy ra PascalCase (`CreateProduct`).
- Prisma: model PascalCase số ít, field camelCase; bảng và cột snake_case qua `@@map`, `@map`.
- Biến môi trường UPPER_SNAKE_CASE. `errorCode` snake_case theo contract. `jobId` dạng `<tên-job>-<id>`, không có `:`.

## Quy tắc riêng của repo

- Mọi response và lỗi phải khớp `docs/API_CONTRACT.md`. Đổi contract thì hỏi chủ repo trước, vì `web-kit` và `flutter-kit` bị ảnh hưởng.
- Prisma luôn ở bản 7. Không chạy `npm install prisma` mà thiếu `@7`; `@prisma/client` và `@prisma/adapter-pg` cũng vậy.
- Ưu tiên gói chính hãng của Nest trước khi tự viết hoặc thêm thư viện khác. Bảng gói ở `docs/ARCHITECTURE.md` mục 8. Thêm thư viện ngoài thì hỏi chủ repo.
- Import tương đối có đuôi `.js`. Không dùng `import type` cho class được inject.
- Mỗi job đặt rõ `attempts` và `backoff`, và phải an toàn khi chạy hai lần.
- Không ghi token, mật khẩu hay dữ liệu cá nhân vào log.
- Không đọc, không ghi `.env`. Biến mới thêm vào `src/config/env.schema.ts` và `.env.example`. Không chạy `prisma init` (lệnh này ghi `.env`).
- Không bật `@nestjs/observe`, không thêm MCP hay dịch vụ gửi dữ liệu ra ngoài.
- `AGENTS.md` (nạp ở dòng đầu file này) do Nest CLI sinh. Chỗ nó khác repo thì theo file này: database là Prisma 7, giữ Express adapter, bỏ qua mục NestJS Observe. Bảng đủ ở `docs/SKILLS.md` mục 3.

## Quy tắc làm việc

- Chọn cách đơn giản nhất giải quyết trọn vấn đề. Không thêm lớp trừu tượng, helper hay thư viện khi chưa thật sự cần.
- Mỗi việc có một cách làm. Tìm pattern có sẵn trong repo trước khi viết mới.
- Không thêm fallback, retry, nhánh tương thích ngược hay giá trị mặc định chỉ để che lỗi.
- Tiền đề sai thì báo lỗi rõ ràng ngay. Không bắt lỗi rồi trả về `null` hay danh sách rỗng.
- Validate ở ranh giới: input người dùng, API, biến môi trường, dịch vụ ngoài. Bên trong thì tin vào type.
- Không dùng `any`, `as unknown as`, `@ts-ignore` để dập lỗi TypeScript. Sửa quan hệ type.
- Sửa ít nhất có thể. Không refactor, đổi tên hay format lại phần không liên quan. Thấy lỗi khác thì báo, không tự sửa.
- Chưa có bằng chứng thì chưa sửa bug. Dùng skill `debug-with-evidence`.
- Không chắc về API của thư viện thì đọc tài liệu đúng phiên bản đang cài, không viết theo trí nhớ.

## Thế nào là xong một việc

- `npm run build`, `npm run lint`, unit test và e2e test của module chạy qua.
- Swagger ở `/docs` mô tả đúng route, body, response và lỗi.
- Response và lỗi khớp `docs/API_CONTRACT.md`.
- Đã tick mục tương ứng trong `docs/SCOPE.md`.
