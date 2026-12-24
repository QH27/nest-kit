import { Module } from '@nestjs/common';
import { PrismaModule } from '../../infra/prisma/prisma.module.js';
import { UsersRepository } from './users.repository.js';

// Chưa có route /users. AuthModule dùng UsersRepository để tạo user, đăng nhập và nạp user ở mỗi request.
@Module({
  imports: [PrismaModule],
  providers: [UsersRepository],
  exports: [UsersRepository],
})
export class UsersModule {}
