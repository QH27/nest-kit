import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { HttpExceptionFilter } from './common/http-exception.filter.js';
import { validationPipe } from './common/validation.js';
import { envSchema } from './config/env.schema.js';
import { HealthModule } from './infra/health/health.module.js';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }), HealthModule],
  providers: [
    { provide: APP_PIPE, useValue: validationPipe },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})
export class AppModule {}
