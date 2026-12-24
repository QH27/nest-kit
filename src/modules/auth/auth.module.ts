import { Module } from '@nestjs/common';
import { PrismaModule } from '../../infra/prisma/prisma.module.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { JwtAuth } from './jwt-auth.js';
import { PrismaAuthenticationStore } from './prisma-authentication.store.js';

// TokenService, PasswordHasher, AuthenticationRegistry, AuthenticationStorage đến từ AuthenticationModule (global, src/app.module.ts).
// JwtAuth và PrismaAuthenticationStore tự đăng ký với gói trong constructor.
@Module({
  imports: [PrismaModule, UsersModule],
  controllers: [AuthController],
  providers: [CredentialsService, JwtAuth, PrismaAuthenticationStore],
})
export class AuthModule {}
