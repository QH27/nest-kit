import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma, type User as UserRow } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import type { NewUser, User } from './users.schemas.js';

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Insert rồi đổi lỗi trùng unique sang 409. Kiểm email trước rồi mới insert thì hai request cùng lúc vẫn lọt.
  async create(data: NewUser): Promise<User> {
    try {
      return toUser(await this.prisma.user.create({ data }));
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Email đã được đăng ký');
      }
      throw error;
    }
  }

  async findById(id: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({ where: { id } });
    return row === null ? null : toUser(row);
  }

  // Chỉ đăng nhập cần passwordHash. Mọi hàm khác trả User, không có hash, nên hash không lọt ra response hay log.
  async findCredentials(email: string): Promise<{ user: User; passwordHash: string } | null> {
    const row = await this.prisma.user.findUnique({ where: { email } });
    return row === null ? null : { user: toUser(row), passwordHash: row.passwordHash };
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: { passwordHash } });
  }
}

function toUser(row: UserRow): User {
  return { id: row.id, email: row.email, name: row.name, role: row.role, createdAt: row.createdAt.toISOString() };
}
