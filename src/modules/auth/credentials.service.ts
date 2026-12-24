import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { UsersRepository } from '../users/users.repository.js';
import type { User } from '../users/users.schemas.js';
import type { AuthResponse, Login, Register } from './auth.schemas.js';

@Injectable()
export class CredentialsService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  // Trùng email: UsersRepository.create() ném 409 conflict.
  async register({ email, password, name }: Register): Promise<AuthResponse> {
    const user = await this.users.create({ email, name, passwordHash: await this.passwordHasher.hash(password) });
    return this.issueTokens(user);
  }

  // Sai mật khẩu và email không tồn tại trả cùng một lỗi.
  async login({ email, password }: Login): Promise<AuthResponse> {
    const user = await this.verify(email, password);
    if (user === null) {
      throw new UnauthorizedException('Sai email hoặc mật khẩu', { errorCode: 'invalid_credentials' });
    }
    return this.issueTokens(user);
  }

  // Luôn gọi PasswordHasher.verify() rồi mới quyết định. Không có user thì gói kiểm một hash giả,
  // nên email không tồn tại tốn thời gian như sai mật khẩu và thời gian trả lời không lộ email nào đã đăng ký.
  private async verify(email: string, password: string): Promise<User | null> {
    const found = await this.users.findCredentials(email);
    const valid = await this.passwordHasher.verify(password, found?.passwordHash);
    if (!valid || found === null) {
      return null;
    }
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.users.updatePasswordHash(found.user.id, await this.passwordHasher.hash(password));
    }
    return found.user;
  }

  private async issueTokens(user: User): Promise<AuthResponse> {
    const tokens = await this.tokens.issue(user.id, { method: 'password' });
    return { ...tokens, user };
  }
}
