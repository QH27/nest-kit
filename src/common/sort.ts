import { z } from 'zod';

export type SortDirection = 'asc' | 'desc';

export interface SortKey<F extends string> {
  field: F;
  direction: SortDirection;
}

// Query ?sort=-createdAt,name: field cách nhau bằng dấu phẩy, dấu - là giảm dần (docs/API_CONTRACT.md mục Danh sách).
// Mỗi module truyền danh sách field được sort. Field ngoài danh sách hoặc lặp lại là 400 validation_failed.
export function sortSchema<const F extends string>(fields: readonly [F, ...F[]], defaultSort: F | `-${F}`) {
  const allowed = new Set<string>(fields);
  const isField = (value: string): value is F => allowed.has(value);
  return z
    .string()
    .default(defaultSort)
    .describe(`Field cách nhau bằng dấu phẩy, dấu - là giảm dần. Field cho phép: ${fields.join(', ')}`)
    .transform((value, ctx) => {
      const keys: SortKey<F>[] = [];
      for (const token of value.split(',')) {
        const descending = token.startsWith('-');
        const field = descending ? token.slice(1) : token;
        if (!isField(field)) {
          ctx.addIssue({ code: 'custom', input: value, message: `Không sort được theo "${field}". Field cho phép: ${fields.join(', ')}` });
          return z.NEVER;
        }
        if (keys.some((key) => key.field === field)) {
          ctx.addIssue({ code: 'custom', input: value, message: `Field "${field}" lặp lại trong sort` });
          return z.NEVER;
        }
        keys.push({ field, direction: descending ? 'desc' : 'asc' });
      }
      return keys;
    });
}

// orderBy cho Prisma: các field theo thứ tự client chọn, thêm id ở cuối, cùng chiều với field cuối.
// id không trùng nên thứ tự luôn xác định, phân trang cursor không trùng, không sót dòng.
export function toOrderBy<F extends string>(sort: readonly SortKey<F>[]): Partial<Record<F | 'id', SortDirection>>[] {
  const last = sort.at(-1);
  if (last === undefined) {
    throw new Error('sort rỗng: sortSchema luôn trả ít nhất một field');
  }
  return [...sort.map((key) => orderEntry<F | 'id'>(key.field, key.direction)), orderEntry<F | 'id'>('id', last.direction)];
}

function orderEntry<K extends string>(field: K, direction: SortDirection): Partial<Record<K, SortDirection>> {
  const entry: Partial<Record<K, SortDirection>> = {};
  entry[field] = direction;
  return entry;
}
