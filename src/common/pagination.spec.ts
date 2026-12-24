import { cursorPageArgs, cursorQuerySchema, encodeCursor, offsetQuerySchema, toCursorPage } from './pagination.js';

const ID = '01a2a8c4-dcb9-754d-beaa-1aa10d2f2ce8';

describe('cursorQuerySchema', () => {
  it('mặc định limit 20, không có cursor', () => {
    expect(cursorQuerySchema.parse({})).toEqual({ limit: 20 });
  });

  it('đổi limit từ chuỗi sang số và giải mã cursor do encodeCursor tạo', () => {
    expect(cursorQuerySchema.parse({ limit: '10', cursor: encodeCursor(ID) })).toEqual({ limit: 10, cursor: ID });
  });

  it.each(['0', '101', '2.5', 'abc'])('limit=%s là lỗi', (limit) => {
    expect(cursorQuerySchema.safeParse({ limit }).success).toBe(false);
  });

  it('cursor không giải mã ra UUID là lỗi ở field cursor', () => {
    const result = cursorQuerySchema.safeParse({ cursor: 'khong-phai-cursor' });

    expect(result.error?.issues).toEqual([expect.objectContaining({ path: ['cursor'], message: 'Cursor không hợp lệ' })]);
  });
});

describe('offsetQuerySchema', () => {
  it('mặc định trang 1, 20 dòng mỗi trang', () => {
    expect(offsetQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20 });
  });

  it.each([
    ['page=0', { page: '0' }],
    ['pageSize=101', { pageSize: '101' }],
  ])('%s là lỗi', (_name, query) => {
    expect(offsetQuerySchema.safeParse(query).success).toBe(false);
  });
});

describe('cursorPageArgs', () => {
  it('trang đầu: lấy limit + 1 dòng', () => {
    expect(cursorPageArgs(10, undefined)).toEqual({ take: 11 });
  });

  it('có cursor: bắt đầu từ dòng cursor và bỏ chính dòng đó', () => {
    expect(cursorPageArgs(10, ID)).toEqual({ take: 11, skip: 1, cursor: { id: ID } });
  });
});

describe('toCursorPage', () => {
  const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('có dòng thứ limit + 1: bỏ dòng đó, nextCursor là id dòng cuối của trang', () => {
    expect(toCursorPage(rows, 2)).toEqual({ items: [{ id: 'a' }, { id: 'b' }], nextCursor: encodeCursor('b') });
  });

  it('không có dòng thứ limit + 1: hết dữ liệu, nextCursor null', () => {
    expect(toCursorPage(rows, 3)).toEqual({ items: rows, nextCursor: null });
  });
});
