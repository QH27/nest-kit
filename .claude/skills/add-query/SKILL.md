---
name: add-query
description: Đổi prisma/schema.prisma và viết truy vấn Prisma 7 cho repo này - migration, index, phân trang cursor có cột phụ, transaction, chống ghi đè đồng thời bằng cột version hoặc khóa dòng, báo cáo bằng SQL thô theo múi giờ Asia/Ho_Chi_Minh. Dùng khi đổi schema.prisma, viết hoặc sửa truy vấn trong *.repository.ts, viết transaction hoặc báo cáo.
---

# Đổi schema và viết truy vấn

Tài liệu dùng trong skill này:

- `docs/ARCHITECTURE.md` mục 5 (quy ước dữ liệu: ID, tiền, thời điểm, tên bảng, version, soft delete, phân trang, báo cáo, log SQL) và mục 4 (repository).
- Skill `prisma-client-api` (truy vấn, transaction, SQL thô) và `prisma-cli` (migrate, generate). Chỗ hai skill này khác repo: `docs/SKILLS.md` mục 3.
- Tài liệu chính thức đúng bản: `https://www.prisma.io/docs/orm/v7`.

File liên quan: `prisma/schema.prisma`, `prisma/migrations/`, `prisma7.config.ts`, `src/infra/prisma/prisma.service.ts`, `src/modules/<tên>/<tên>.repository.ts`, `src/modules/reports/reports.repository.ts`.

## Trước khi viết

1. Kiểm Prisma đã cài là bản 7: `npm ls prisma @prisma/client @prisma/adapter-pg`. Chưa cài thì không chạy `npx prisma`, vì npx sẽ tải Prisma 8 RC.
2. Truy vấn chỉ nằm trong `*.repository.ts` của module sở hữu bảng. Module khác cần dữ liệu đó thì gọi provider được export, không truy vấn thẳng bảng của module khác.

## Các bước

1. **Sửa schema, rồi tạo migration.** Không sửa database bằng tay, không dùng `prisma db push`.
   - Model theo `docs/ARCHITECTURE.md` mục 5: `id String @id @default(uuid(7)) @db.Uuid`, `@db.Timestamptz(3)`, `@@map` và `@map` snake_case.
   - Tạo và áp: `npx prisma migrate dev --name <việc-thay-đổi>`.
   - Cần SQL mà schema không diễn tả được (index GIN `pg_trgm`, extension): `npx prisma migrate dev --name <tên> --create-only`, sửa file SQL vừa sinh trong `prisma/migrations/`, rồi chạy lại `npx prisma migrate dev`.
   - Sau đó chạy `npx prisma generate`: `migrate dev` của Prisma 7 không tự sinh lại client.
   - Prisma báo cần reset database hoặc có lệnh làm mất dữ liệu (`migrate reset`, `--force-reset`, `--accept-data-loss`): dừng, nói rõ mất gì, chờ chủ repo đồng ý ngay trong phiên.
2. **Index theo cột lọc và sắp xếp.**
   - Mỗi filter và mỗi sort mà endpoint cho phép có index phù hợp. Sort nhiều cột thì index ghép đúng thứ tự, có `id` ở cuối: `@@index([createdAt(sort: Desc), id(sort: Desc)])`.
   - Bảng soft delete: index hoặc unique chỉ áp cho dòng chưa xóa thì thêm `where: { deletedAt: null }`, ví dụ `@@unique([sku], where: { deletedAt: null })`. Preview feature `partialIndexes` đã bật trong generator.
3. **Phân trang cursor có cột phụ để thứ tự không trùng.**
   - `orderBy` là sort người dùng chọn, luôn thêm `{ id: <cùng chiều> }` ở cuối.
   - `cursor: { id }`, `skip: 1` khi có cursor, `take: limit + 1`. Có hàng thứ `limit + 1` thì còn trang sau; bỏ hàng đó, `nextCursor` là id hàng cuối, mã hóa bằng hàm trong `src/common/pagination.ts`. Hết thì `nextCursor: null`.
   - Offset (chỉ route `/admin/...`): `findMany({ skip, take })` và `count()` cùng `where`, chạy trong một `$transaction([...])`.
4. **Ghi nhiều bảng thì dùng transaction.**
   - Các thao tác độc lập: `$transaction([a, b])`.
   - Thao tác sau cần kết quả thao tác trước: `$transaction(async (tx) => { ... })`, mọi truy vấn bên trong dùng `tx`, không dùng client gốc.
   - Không gọi API ngoài, không đẩy job, không gửi email bên trong transaction. Làm sau khi commit.
   - Audit log ghi trong cùng transaction với thay đổi.
5. **Dữ liệu có thể bị sửa cùng lúc** thì chọn một:
   - Cột version (mặc định cho `PATCH` từ client): `updateMany({ where: { id, version }, data: { ...thayĐổi, version: { increment: 1 } } })`. `count === 0` thì kiểm bản ghi còn không: không còn là 404, còn là 409 `ConflictException`.
   - Khóa dòng (đọc rồi sửa trong server, như trừ kho, trừ số dư): trong `$transaction(async (tx) => ...)`, ``await tx.$queryRaw`SELECT ... FROM products WHERE id = ${id}::uuid FOR UPDATE` `` rồi mới cập nhật.
   - Lỗi `P2034` (xung đột ghi khi `Serializable`) chỉ xảy ra nếu đã chọn isolation `Serializable`; không đổi isolation khi chưa có lý do.
6. **Báo cáo phức tạp dùng SQL thô có tham số.**
   - Chỉ dùng tagged template: ``prisma.$queryRaw`... ${value} ...` ``. Không dùng `$queryRawUnsafe`, không nối chuỗi từ input.
   - Gom nhóm theo múi giờ Việt Nam: `date_trunc('week', created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')`. Lọc khoảng ngày bằng ranh giới đã đổi sang UTC.
   - Kiểu trả về khai báo rõ. Cột `bigint` và `numeric` của PostgreSQL ra dạng `bigint`, `Decimal` trong JS: đổi sang number theo quy ước tiền và kiểm tràn.
   - Ngày trả ra `YYYY-MM-DD`, thời điểm trả ra ISO 8601 UTC.
7. **Đổi lỗi Prisma trong repository**: `P2002` sang `ConflictException`, `P2025` sang `NotFoundException`. Lỗi khác để nguyên cho filter trả 500.

## Xem SQL và tránh N+1

- `PrismaService` phát sự kiện `query`. Ở dev bật `PRISMA_LOG_QUERIES=true` để in câu SQL; đọc câu SQL thật của truy vấn vừa viết, kiểm `WHERE`, `ORDER BY`, `LIMIT` đúng như ý.
- Chạy `EXPLAIN ANALYZE` cho truy vấn danh sách và báo cáo trên dữ liệu đủ lớn, xác nhận index được dùng.
- Không gọi truy vấn trong vòng lặp. Lấy relation bằng `include` hoặc `select` lồng nhau, hoặc một truy vấn `where: { id: { in: ids } }`.
- Test đếm số query qua `$on('query')`: một endpoint danh sách chạy số query cố định, không tăng theo số dòng.

## Test

- Test với database thật `nest_kit_test`, đã áp migration bằng `prisma migrate deploy`, không mock Prisma.
- Phân trang: nhiều dòng cùng giá trị cột sort, đọc hết các trang, không trùng, không sót.
- Version: hai lần cập nhật cùng `version`, lần sau 409.
- Transaction: ném lỗi giữa chừng, không bảng nào bị ghi.
- Báo cáo: dữ liệu nằm sát ranh giới ngày theo giờ Việt Nam (ví dụ `2026-12-21T17:30:00Z` là 00:30 ngày 22) rơi đúng nhóm.

## Xong khi

- Đã xem câu SQL Prisma sinh ra cho mọi truy vấn mới.
- Không có N+1: test đếm query chạy qua.
- Có test chạy trên database thật.
- Migration nằm trong `prisma/migrations/`, `npx prisma migrate status` báo không còn migration chờ.
