import { z } from 'zod';

// Schema cho process.env, truyền vào ConfigModule.forRoot({ validationSchema }).
// Thêm biến mới ở đây và ở .env.example.
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  JWT_SECRET: z.string().refine((value) => Buffer.byteLength(value, 'utf8') >= 32, {
    message: 'JWT_SECRET phải dài tối thiểu 32 byte',
  }),
  PRISMA_LOG_QUERIES: z.stringbool().default(false),
});

export type Env = z.infer<typeof envSchema>;
