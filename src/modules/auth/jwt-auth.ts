import { type ExecutionContext, Injectable } from '@nestjs/common';
import { AuthenticationError, AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';
import { UsersRepository } from '../users/users.repository.js';
import type { User } from '../users/users.schemas.js';

// Kiểu user của @CurrentUser(), AuthenticationContext và các provider.
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
  }
}

// Xác thực `Authorization: Bearer <access token>`, token do TokenService ký với option accessToken của module.
@Injectable()
export class JwtAuth extends JwtBearerProvider<User> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  // Token hỏng, sai chữ ký, hết hạn, hoặc user đã bị xóa: gói ném AuthenticationError không có code
  // (header WWW-Authenticate đã có error="invalid_token"). Contract cần errorCode invalid_token.
  override async authenticate(context: ExecutionContext) {
    try {
      return await super.authenticate(context);
    } catch (error) {
      if (error instanceof AuthenticationError && error.code === undefined) {
        throw new AuthenticationError(error.message, { challenge: error.challenge, code: 'invalid_token', cause: error });
      }
      throw error;
    }
  }

  // Nạp user ở mọi request: user bị xóa hay đổi vai trò có hiệu lực ngay, không chờ token hết hạn.
  protected validate({ sub }: JwtClaims): Promise<User | null> {
    return sub === undefined ? Promise.resolve(null) : this.users.findById(sub);
  }
}
