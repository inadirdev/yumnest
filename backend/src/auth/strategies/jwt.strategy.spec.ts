import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { User, UserRole } from '../../users/entities/user.entity';
import { UsersService } from '../../users/users.service';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy account status', () => {
  const usersService = { findById: jest.fn() };
  const strategy = new JwtStrategy(
    { getOrThrow: () => 'test-secret' } as unknown as ConfigService,
    usersService as unknown as UsersService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('rejects protected requests made with a token for a deactivated account', async () => {
    usersService.findById.mockResolvedValue(
      Object.assign(new User(), { id: 'user-id', isActive: false }),
    );

    await expect(
      strategy.validate({
        sub: 'user-id',
        email: 'user@example.test',
        role: UserRole.CUSTOMER,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('returns a safe authenticated profile for active accounts', async () => {
    usersService.findById.mockResolvedValue(
      Object.assign(new User(), {
        id: 'user-id',
        fullName: 'Sample User',
        email: 'user@example.test',
        phone: null,
        role: UserRole.CUSTOMER,
        isActive: true,
        password: 'never-return-this',
      }),
    );

    const profile = await strategy.validate({
      sub: 'user-id',
      email: 'user@example.test',
      role: UserRole.CUSTOMER,
    });

    expect(profile).toMatchObject({ id: 'user-id', isActive: true });
    expect(profile).not.toHaveProperty('password');
  });
});