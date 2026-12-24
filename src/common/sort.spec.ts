import { sortSchema, toOrderBy } from './sort.js';

const schema = sortSchema(['createdAt', 'name', 'priceAmount'], '-createdAt');

describe('sortSchema', () => {
  it('đọc field theo thứ tự client gửi, dấu - là giảm dần', () => {
    expect(schema.parse('-priceAmount,name')).toEqual([
      { field: 'priceAmount', direction: 'desc' },
      { field: 'name', direction: 'asc' },
    ]);
  });

  it('không gửi sort thì dùng sort mặc định', () => {
    expect(schema.parse(undefined)).toEqual([{ field: 'createdAt', direction: 'desc' }]);
  });

  it.each([
    ['field ngoài danh sách', 'price', 'Không sort được theo "price". Field cho phép: createdAt, name, priceAmount'],
    ['chuỗi rỗng', '', 'Không sort được theo "". Field cho phép: createdAt, name, priceAmount'],
    ['field lặp lại', 'name,-name', 'Field "name" lặp lại trong sort'],
  ])('%s là lỗi', (_name, value, message) => {
    expect(schema.safeParse(value).error?.issues.map((issue) => issue.message)).toEqual([message]);
  });
});

describe('toOrderBy', () => {
  it('thêm id ở cuối, cùng chiều với field cuối', () => {
    expect(
      toOrderBy([
        { field: 'priceAmount', direction: 'desc' },
        { field: 'name', direction: 'asc' },
      ]),
    ).toEqual([{ priceAmount: 'desc' }, { name: 'asc' }, { id: 'asc' }]);
    expect(toOrderBy([{ field: 'createdAt', direction: 'desc' }])).toEqual([{ createdAt: 'desc' }, { id: 'desc' }]);
  });
});
