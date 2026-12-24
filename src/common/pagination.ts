import { z } from 'zod';

// Danh sách theo docs/API_CONTRACT.md mục Danh sách: cursor mặc định, offset chỉ cho route /admin/...
// Cách dùng với Prisma: docs/ARCHITECTURE.md mục 5.
const MAX_PAGE_SIZE = 100;

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

export interface OffsetPage<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

// nextCursor là id của dòng cuối, mã hóa base64url: client không đọc nội dung cursor.
export function encodeCursor(id: string): string {
  return Buffer.from(id, 'utf8').toString('base64url');
}

const cursorSchema = z
  .string()
  .transform((value) => Buffer.from(value, 'base64url').toString('utf8'))
  .pipe(z.uuid({ error: 'Cursor không hợp lệ' }));

// Query ?limit=20&cursor=...; cursor sau khi parse là id đã giải mã.
export const cursorQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20).describe(`Số dòng mỗi trang, tối đa ${MAX_PAGE_SIZE}`),
  cursor: cursorSchema.optional().describe('nextCursor của trang trước; bỏ trống để lấy trang đầu'),
});

// Query ?page=1&pageSize=20, chỉ cho bảng quản trị cần số trang.
export const offsetQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1).describe('Trang, bắt đầu từ 1'),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20).describe(`Số dòng mỗi trang, tối đa ${MAX_PAGE_SIZE}`),
});

export function cursorPageSchema<T extends z.ZodType>(item: T) {
  return z.object({ items: z.array(item), nextCursor: z.string().nullable() });
}

export function offsetPageSchema<T extends z.ZodType>(item: T) {
  return z.object({ items: z.array(item), page: z.int(), pageSize: z.int(), total: z.int() });
}

// Tham số findMany cho một trang cursor. Lấy limit + 1 dòng để biết còn trang sau không.
// Prisma trả dòng cursor ở đầu kết quả nên bỏ nó bằng skip: 1. orderBy phải có id ở cuối (toOrderBy ở sort.ts).
export function cursorPageArgs(limit: number, cursor: string | undefined) {
  return cursor === undefined ? { take: limit + 1 } : { take: limit + 1, skip: 1, cursor: { id: cursor } };
}

// Dòng lấy bằng cursorPageArgs thành một trang: có dòng thứ limit + 1 thì còn trang sau.
export function toCursorPage<T extends { id: string }>(rows: T[], limit: number): CursorPage<T> {
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return { items, nextCursor: rows.length > limit && last !== undefined ? encodeCursor(last.id) : null };
}
