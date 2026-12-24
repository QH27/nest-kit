import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { HttpExceptionFilter } from './common/http-exception.filter.js';
import { throttlerOptions } from './common/throttler.js';
import { validationPipe } from './common/validation.js';
import { type Env, envSchema } from './config/env.schema.js';
import { HealthModule } from './infra/health/health.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { UsersModule } from './modules/users/users.module.js';

// Guard toàn cục chạy theo thứ tự module, module gốc trước: ThrottlerGuard (providers bên dưới),
// rồi guard của AuthenticationModule, rồi của AuthorizationModule. AuthorizationModule phải import sau AuthenticationModule.
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        accessToken: { key: config.get('JWT_SECRET', { infer: true }), ttl: '15m' },
      }),
    }),
    AuthorizationModule.forRoot(),
    ThrottlerModule.forRoot(throttlerOptions),
    HealthModule,
    UsersModule,
    AuthModule,
  ],
  providers: [
    { provide: APP_PIPE, useValue: validationPipe },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
