import { Injectable } from '@nestjs/common';
import { AuthenticationStorage, type RefreshTokenRecord, type RefreshTokenStore } from '@nestjs/authentication';
import { z } from 'zod';
import type { RefreshToken as RefreshTokenRow } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';

// claims (amr, auth_time, ...) do gói đặt, luôn là JSON. Parse ở cả hai chiều để khớp kiểu cột Json của Prisma.
const claimsSchema = z.record(z.string(), z.json());

// Store refresh token cho TokenService. Luật của từng hàm nằm trong interface RefreshTokenStore của @nestjs/authentication,
// kiểm bằng authenticationStoreContract() (test/prisma-authentication-store.e2e-spec.ts).
@Injectable()
export class PrismaAuthenticationStore implements RefreshTokenStore {
  constructor(
    private readonly prisma: PrismaService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const row = await this.prisma.refreshToken.findUnique({ where: { id } });
    return row === null ? undefined : toRecord(row);
  }

  // Trước khi lưu, xóa token của các họ đã quá familyExpiresAt cùng dấu thu hồi của họ đó, để bảng không lớn mãi.
  // Token nào của họ đó lưu sau cũng đã quá hạn, nên dấu thu hồi không còn cần. Thời điểm lấy từ đồng hồ của TokenService.
  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    await this.prisma.$executeRaw`
      WITH expired AS (
        DELETE FROM refresh_tokens WHERE family_expires_at <= ${record.createdAt} RETURNING family_id
      )
      DELETE FROM revoked_refresh_token_families WHERE family_id IN (SELECT family_id FROM expired)`;
    await this.prisma.refreshToken.create({
      data: {
        id: record.id,
        familyId: record.familyId,
        userId: record.userId,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
        familyExpiresAt: record.familyExpiresAt,
        usedAt: record.usedAt,
        claims: record.claims === undefined ? undefined : claimsSchema.parse(record.claims),
      },
    });
  }

  // Một câu UPDATE ... WHERE used_at IS NULL. Nhiều request cùng dùng một token thì đúng một câu cập nhật được dòng đó.
  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const { count } = await this.prisma.refreshToken.updateMany({ where: { id, usedAt: null }, data: { usedAt: at } });
    return count === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.prisma.revokedRefreshTokenFamily.createMany({ data: [{ familyId }], skipDuplicates: true });
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const row = await this.prisma.revokedRefreshTokenFamily.findUnique({ where: { familyId } });
    return row !== null;
  }

  // Thu hồi các họ user đang có, trong một câu. Họ bắt đầu sau đó không bị ảnh hưởng.
  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO revoked_refresh_token_families (family_id)
      SELECT DISTINCT family_id FROM refresh_tokens WHERE user_id = ${userId}
      ON CONFLICT DO NOTHING`;
  }
}

// Field tùy chọn trả về là undefined (không có key), không phải null, theo interface của gói.
function toRecord(row: RefreshTokenRow): RefreshTokenRecord {
  return {
    id: row.id,
    familyId: row.familyId,
    userId: row.userId,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    familyExpiresAt: row.familyExpiresAt,
    ...(row.usedAt !== null && { usedAt: row.usedAt }),
    ...(row.claims !== null && { claims: claimsSchema.parse(row.claims) }),
  };
}
