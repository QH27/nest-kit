---
name: add-module
description: Thêm module hoặc endpoint mới trong src/modules/ theo mẫu src/modules/products, gồm schema Zod cho input, controller mỏng, khai báo quyền cho từng route, mô tả Swagger và e2e test. Dùng khi thêm module, controller, route, hoặc đổi request, response, quyền của một endpoint trong src/modules/.
---

# Thêm module hoặc endpoint

Tài liệu dùng trong skill này:

- `docs/API_CONTRACT.md`: body, status, lỗi, phân trang, sort.
- `docs/ARCHITECTURE.md`: mục 3 (chiều phụ thuộc), mục 4 (file trong một module), mục 5 (quy ước dữ liệu), mục 6 (bảng đổi lỗi), mục 7 (auth, policy).
- Skill `nestjs-feature`, và `docs/SKILLS.md` mục 3 cho chỗ skill đó khác repo.

## Trước khi viết

1. Đọc skill `nestjs-feature`.
2. Mở `src/modules/products/` và làm theo đúng cấu trúc đó. Chưa có `products` (trước giai đoạn 3) thì theo cây file ở `docs/ARCHITECTURE.md` mục 4.
3. Đối chiếu route với `docs/API_CONTRACT.md`. Route, field hay `errorCode` chưa có trong contract mà client sẽ dùng thì dừng và hỏi chủ repo trước khi viết.
4. Truy vấn mới hoặc đổi `prisma/schema.prisma` thì dùng thêm skill `add-query`.

## Các bước

1. **File của module**, đặt trong `src/modules/<tên>/`:
   - `<tên>.module.ts`: `controllers`, `providers`; `exports` chỉ những gì module khác inject.
   - `<tên>.schemas.ts`: schema Zod cho body, query, param, response, và kiểu suy ra bằng `z.infer`.
   - `<tên>.controller.ts`, `<tên>.service.ts`, `<tên>.repository.ts`, `<tên>.policy.ts`.
   - Thêm module vào `imports` của `src/app.module.ts`.
2. **Schema Zod cho input**:
   - Body: `z.object()` (bỏ field lạ). Field có thể thiếu thì `.optional()`, không dùng `.nullable()` nếu contract không cho `null`.
   - ID trong path: `z.uuid()`. Số và ngày trong query: `z.coerce.number()`, boolean: `z.stringbool()`.
   - Danh sách: `limit` hoặc `pageSize` tối đa 100, schema cursor và offset lấy từ `src/common/pagination.ts`, `sort` theo danh sách field cho phép, dùng `src/common/sort.ts`.
   - Gắn vào tham số: `@Body({ schema: createXSchema })`, `@Param('id', { schema: z.uuid() })`, `@Query({ schema: listXQuerySchema })`. Lỗi validate thành 400 `validation_failed` qua filter, không tự ném.
3. **Controller mỏng**:
   - Mỗi route: đọc tham số, gọi đúng một hàm service, trả kết quả.
   - Status theo contract: `POST` tạo mới để mặc định 201; `POST` không tạo gì thêm `@HttpCode(200)`; `DELETE` thêm `@HttpCode(204)` và không trả body.
   - Route tĩnh khai báo trước route có `:id`.
   - Không đọc Prisma, không bắt lỗi rồi trả giá trị khác.
4. **Service**:
   - Nghiệp vụ và kiểm quyền theo chủ sở hữu: nạp bản ghi qua repository, rồi `authorize(XPolicy, 'update', user, record)`.
   - Không tìm thấy thì `NotFoundException`. Xung đột thì `ConflictException`. Không bắt lỗi rồi trả `null` hay danh sách rỗng.
   - User hiện tại lấy từ `@CurrentUser()` ở controller truyền xuống, hoặc `AuthenticationContext.requireUser()`.
5. **Repository**: mọi truy vấn của module; đổi row sang kiểu response (không trả row Prisma, không lộ `passwordHash`); đổi `P2002` sang `ConflictException`, `P2025` sang `NotFoundException`.
6. **Khai báo quyền cho từng route**. `@nestjs/authorization` chặn mọi route không khai báo, nên route nào cũng phải có đúng một trong:
   - `@Can(XPolicy, '<ability>')`: kiểm theo vai trò.
   - `@Can.Anyone()`: user nào đã đăng nhập cũng được; quyền chủ sở hữu kiểm trong service.
   - `@Public()`: không cần đăng nhập. Chỉ dùng khi contract cho phép.
   - Policy trong `<tên>.policy.ts` đọc vai trò từ user đã nạp từ database, không đọc từ claim của token.
7. **Swagger**: mỗi route có tóm tắt, response thành công, và các response lỗi nó có thể trả (400, 401, 403, 404, 409) theo body lỗi của contract. Route cần token khai báo bearer auth.
8. **E2e** ở `test/<tên>.e2e-spec.ts`, dùng app từ `AppModule` và `configureApp(app)`, database `nest_kit_test`. Mỗi route có ít nhất:
   - Ca đúng: status chính xác (`expect(201)`, `expect(200)`, `expect(204)`) và body đúng hình dạng.
   - 400: body hoặc query sai, có `errorCode: 'validation_failed'` và `fieldErrors`.
   - 401: không gửi token, `errorCode: 'missing_credentials'`.
   - 403: user không có quyền (sai vai trò hoặc không phải chủ sở hữu), `errorCode: 'forbidden'`.
   - 404: id không tồn tại, `errorCode: 'not_found'`.
   - Route `@Public()` thì thay ca 401 bằng ca gọi không token vẫn chạy.
   - Body lỗi nào cũng kiểm đủ `statusCode`, `errorCode`, `message`, `requestId`.
9. **Unit test** cho service ở `src/modules/<tên>/<tên>.service.spec.ts` nếu có luật nghiệp vụ, repository mock bằng `vi.fn()`.

## Lỗi hay gặp

- `Nest can't resolve dependencies`: provider chưa có trong module, hoặc class bị `import type`.
- Quên `@HttpCode(200)` ở `POST` không tạo gì: test `expect(200)` sẽ bắt được.
- Import tương đối thiếu đuôi `.js`.
- Gọi service của module khác mà chưa import module đó và chưa `exports` provider.

## Xong khi

- Response và lỗi khớp `docs/API_CONTRACT.md`, e2e kiểm bằng status và `errorCode` chính xác.
- Không route nào thiếu khai báo quyền: log khởi động của `@nestjs/authorization` không liệt kê handler nào chưa khai báo.
- `npm run build`, `npm run lint`, `npm test`, `npm run test:e2e` chạy qua.
- Swagger ở `/docs` mô tả đủ route mới.
- Đã tick mục tương ứng trong `docs/SCOPE.md`.
