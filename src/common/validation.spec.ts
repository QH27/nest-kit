import { z } from 'zod';
import { ValidationFailedException, validationPipe } from './validation.js';

const schema = z.object({
  email: z.email(),
  items: z.array(z.object({ name: z.string() })),
});

describe('validationPipe', () => {
  it('ném ValidationFailedException, field là đường dẫn nối bằng dấu chấm', async () => {
    const result = validationPipe.transform({ email: 'khong-phai-email', items: [{}] }, { type: 'body', schema });

    await expect(result).rejects.toBeInstanceOf(ValidationFailedException);
    await expect(result).rejects.toMatchObject({
      fieldErrors: [
        { field: 'email', message: expect.any(String) },
        { field: 'items.0.name', message: expect.any(String) },
      ],
    });
  });

  it('lỗi ở gốc giá trị có field rỗng', async () => {
    await expect(validationPipe.transform(undefined, { type: 'body', schema })).rejects.toMatchObject({
      fieldErrors: [{ field: '', message: expect.any(String) }],
    });
  });

  it('trả giá trị đã qua schema', async () => {
    const coerce = z.object({ limit: z.coerce.number() });

    await expect(validationPipe.transform({ limit: '20' }, { type: 'query', schema: coerce })).resolves.toEqual({ limit: 20 });
  });
});
