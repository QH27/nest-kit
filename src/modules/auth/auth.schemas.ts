import { z } from 'zod';
import { userSchema } from '../users/users.schemas.js';

// Email lưu và so sánh ở dạng chữ thường (prisma/schema.prisma, model User).
const emailSchema = z.email().toLowerCase();

// Luật độ dài mật khẩu chỉ áp lúc đăng ký. Đăng nhập không áp, để mật khẩu đặt theo luật cũ vẫn dùng được.
export const registerSchema = z.object({
  email: emailSchema,
  password: z.string().min(8).max(128),
  name: z.string().trim().min(1).max(100),
});
export type Register = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
});
export type Login = z.infer<typeof loginSchema>;

export const refreshTokenBodySchema = z.object({
  refreshToken: z.string().min(1),
});
export type RefreshTokenBody = z.infer<typeof refreshTokenBodySchema>;

// Dạng TokenPair của @nestjs/authentication. expiresIn là số giây access token còn sống (900 với 15 phút).
export const tokenPairSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresIn: z.int(),
});

export const authResponseSchema = tokenPairSchema.extend({ user: userSchema });
export type AuthResponse = z.infer<typeof authResponseSchema>;
