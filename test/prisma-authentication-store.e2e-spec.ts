import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { Test, type TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/infra/prisma/prisma.service.js';
import { PrismaAuthenticationStore } from '../src/modules/auth/prisma-authentication.store.js';
import { truncateAllTables } from './database.js';

describe('PrismaAuthenticationStore: authenticationStoreContract() trên PostgreSQL (e2e)', () => {
  let moduleRef: TestingModule;
  let store: PrismaAuthenticationStore;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    await moduleRef.init();
    await truncateAllTables(moduleRef.get(PrismaService));
    store = moduleRef.get(PrismaAuthenticationStore);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  // concurrent: thêm các ca gọi song song trên một token qua pool kết nối của PrismaPg.
  // Store đọc rồi mới ghi (thay vì một câu ghi có điều kiện) sẽ trượt các ca này.
  const cases = authenticationStoreContract(() => ({ refreshTokens: store }), {
    contracts: ['refreshTokens'],
    concurrent: true,
  });
  for (const contractCase of cases) {
    it(contractCase.name, () => contractCase.run());
  }
});
