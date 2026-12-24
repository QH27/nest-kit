import { z } from 'zod';

// Dạng user trong response, theo docs/API_CONTRACT.md mục Đăng nhập. Không có passwordHash.
export const userSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  name: z.string(),
  role: z.enum(['user', 'admin']),
  createdAt: z.iso.datetime(),
});
export type User = z.infer<typeof userSchema>;

export interface NewUser {
  email: string;
  name: string;
  passwordHash: string;
}
