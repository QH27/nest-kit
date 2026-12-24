import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public, TokenService, type TokenPair } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { hours, minutes, SkipThrottle, Throttle } from '@nestjs/throttler';
import { ApiErrorResponse } from '../../common/swagger.js';
import { type User, userSchema } from '../users/users.schemas.js';
import {
  type AuthResponse,
  authResponseSchema,
  type Login,
  loginSchema,
  type RefreshTokenBody,
  refreshTokenBodySchema,
  type Register,
  registerSchema,
  tokenPairSchema,
} from './auth.schemas.js';
import { CredentialsService } from './credentials.service.js';

// Route và body theo docs/API_CONTRACT.md mục Đăng nhập. Giới hạn đăng nhập, đăng ký theo src/common/throttler.ts.
@ApiTags('auth')
@ApiErrorResponse(429, 'rate_limited')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly tokens: TokenService,
  ) {}

  @Public()
  @Post('register')
  @SkipThrottle({ account: true })
  @Throttle({ default: { limit: 10, ttl: hours(1) } })
  @ApiOperation({ summary: 'Đăng ký tài khoản; trả token và user như đăng nhập' })
  @ApiCreatedResponse({ standardSchema: authResponseSchema })
  @ApiErrorResponse(400, 'validation_failed')
  @ApiErrorResponse(409, 'conflict')
  register(@Body({ schema: registerSchema }) body: Register): Promise<AuthResponse> {
    return this.credentials.register(body);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: minutes(15) } })
  @ApiOperation({ summary: 'Đăng nhập bằng email và mật khẩu' })
  @ApiOkResponse({ standardSchema: authResponseSchema })
  @ApiErrorResponse(400, 'validation_failed')
  @ApiErrorResponse(401, 'invalid_credentials')
  login(@Body({ schema: loginSchema }) body: Login): Promise<AuthResponse> {
    return this.credentials.login(body);
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Đổi refresh token lấy cặp token mới; mỗi refresh token dùng một lần' })
  @ApiOkResponse({ standardSchema: tokenPairSchema })
  @ApiErrorResponse(400, 'validation_failed')
  @ApiErrorResponse(401, 'refresh_token_invalid', 'refresh_token_expired', 'refresh_token_reused')
  refresh(@Body({ schema: refreshTokenBodySchema }) body: RefreshTokenBody): Promise<TokenPair> {
    return this.tokens.refresh(body.refreshToken);
  }

  // Thu hồi cả họ token của phiên đó. Token không tồn tại cũng trả 204 (RFC 7009).
  @Public()
  @Post('logout')
  @HttpCode(204)
  @ApiOperation({ summary: 'Đăng xuất phiên của refresh token này' })
  @ApiNoContentResponse({ description: 'Đã thu hồi họ token của phiên này' })
  @ApiErrorResponse(400, 'validation_failed')
  async logout(@Body({ schema: refreshTokenBodySchema }) body: RefreshTokenBody): Promise<void> {
    await this.tokens.revoke(body.refreshToken);
  }

  // Access token đã phát vẫn dùng được tới khi hết hạn (15 phút).
  @Can.Anyone()
  @Post('logout-all')
  @HttpCode(204)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Đăng xuất mọi thiết bị: thu hồi mọi refresh token của user' })
  @ApiNoContentResponse({ description: 'Đã thu hồi mọi họ token của user' })
  @ApiErrorResponse(401, 'missing_credentials', 'invalid_token')
  logoutAll(@CurrentUser('id') userId: string): Promise<void> {
    return this.tokens.revokeAll(userId);
  }

  @Can.Anyone()
  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'User đang đăng nhập' })
  @ApiOkResponse({ standardSchema: userSchema })
  @ApiErrorResponse(401, 'missing_credentials', 'invalid_token')
  me(@CurrentUser() user: User): User {
    return user;
  }
}
