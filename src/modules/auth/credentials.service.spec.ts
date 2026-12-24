import { UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { UsersRepository } from '../users/users.repository.js';
import type { User } from '../users/users.schemas.js';
import { CredentialsService } from './credentials.service.js';

describe('CredentialsService', () => {
  const user: User = {
    id: '0193f5a2-7c4e-7000-8000-000000000001',
    email: 'an@example.com',
    name: 'An',
    role: 'user',
    createdAt: '2026-12-24T00:00:00.000Z',
  };
  const tokenPair = { accessToken: 'access', refreshToken: 'refresh', expiresIn: 900 };
  const users = { create: vi.fn(), findCredentials: vi.fn(), updatePasswordHash: vi.fn() };
  const passwordHasher = { hash: vi.fn(), verify: vi.fn(), needsRehash: vi.fn() };
  const tokens = { issue: vi.fn() };
  let service: CredentialsService;

  beforeEach(async () => {
    vi.resetAllMocks();
    tokens.issue.mockResolvedValue(tokenPair);
    passwordHasher.hash.mockResolvedValue('hash-moi');
    const moduleRef = await Test.createTestingModule({
      providers: [
        CredentialsService,
        { provide: UsersRepository, useValue: users },
        { provide: PasswordHasher, useValue: passwordHasher },
        { provide: TokenService, useValue: tokens },
      ],
    }).compile();
    service = moduleRef.get(CredentialsService);
  });

  it('register lưu hash của mật khẩu, không lưu mật khẩu, rồi phát token cho user mới', async () => {
    users.create.mockResolvedValue(user);

    const result = await service.register({ email: user.email, password: 'mat-khau-1', name: 'An' });

    expect(passwordHasher.hash).toHaveBeenCalledWith('mat-khau-1');
    expect(users.create).toHaveBeenCalledWith({ email: user.email, name: 'An', passwordHash: 'hash-moi' });
    expect(tokens.issue).toHaveBeenCalledWith(user.id, { method: 'password' });
    expect(result).toEqual({ ...tokenPair, user });
  });

  it('login đúng mật khẩu trả token và user', async () => {
    users.findCredentials.mockResolvedValue({ user, passwordHash: 'hash-cu' });
    passwordHasher.verify.mockResolvedValue(true);

    await expect(service.login({ email: user.email, password: 'mat-khau-1' })).resolves.toEqual({ ...tokenPair, user });
    expect(users.updatePasswordHash).not.toHaveBeenCalled();
  });

  it('login với email không tồn tại vẫn kiểm hash (hash giả của gói), rồi trả 401 invalid_credentials', async () => {
    users.findCredentials.mockResolvedValue(null);
    passwordHasher.verify.mockResolvedValue(false);

    const error = await service.login({ email: 'khong-co@example.com', password: 'mat-khau-1' }).catch((e: unknown) => e);

    expect(passwordHasher.verify).toHaveBeenCalledWith('mat-khau-1', undefined);
    expect(error).toBeInstanceOf(UnauthorizedException);
    expect(error).toMatchObject({ errorCode: 'invalid_credentials' });
    expect(tokens.issue).not.toHaveBeenCalled();
  });

  it('login sai mật khẩu trả 401 invalid_credentials, không phát token', async () => {
    users.findCredentials.mockResolvedValue({ user, passwordHash: 'hash-cu' });
    passwordHasher.verify.mockResolvedValue(false);

    await expect(service.login({ email: user.email, password: 'sai' })).rejects.toMatchObject({
      errorCode: 'invalid_credentials',
    });
    expect(tokens.issue).not.toHaveBeenCalled();
  });

  it('login đúng mật khẩu với hash theo tham số cũ thì lưu hash mới', async () => {
    users.findCredentials.mockResolvedValue({ user, passwordHash: 'hash-cu' });
    passwordHasher.verify.mockResolvedValue(true);
    passwordHasher.needsRehash.mockReturnValue(true);

    await service.login({ email: user.email, password: 'mat-khau-1' });

    expect(users.updatePasswordHash).toHaveBeenCalledWith(user.id, 'hash-moi');
  });
});
