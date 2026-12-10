import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { User, UserRole } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

describe('AuthService', () => {
  let authService: AuthService;
  let usersService: Pick<
    UsersService,
    'findByEmail' | 'createCustomer' | 'findById'
  >;
  let jwtService: Pick<JwtService, 'signAsync'>;

  beforeEach(async () => {
    usersService = {
      findByEmail: jest.fn<UsersService['findByEmail']>(),
      createCustomer: jest.fn<UsersService['createCustomer']>(),
      findById: jest.fn<UsersService['findById']>(),
    };
    jwtService = {
      signAsync: jest.fn<JwtService['signAsync']>(),
    };

    const app: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    authService = app.get<AuthService>(AuthService);
  });

  it('hashes the password and returns only a safe profile when registering', async () => {
    const password = 'a-strong-password';
    usersService.findByEmail = jest.fn().mockResolvedValue(null);
    usersService.createCustomer = jest.fn().mockImplementation(
      async ({ fullName, email, passwordHash, phone }) =>
        createUser({
          fullName,
          email,
          password: passwordHash,
          phone: phone ?? null,
        }),
    );

    const result = await authService.register({
      fullName: '  Alex Customer ',
      email: '  ALEX@EXAMPLE.COM ',
      password,
      phone: '+15551234567',
    } as RegisterDto);

    const savedInput = usersService.createCustomer.mock.calls[0][0];
    expect(savedInput).toEqual({
      fullName: 'Alex Customer',
      email: 'alex@example.com',
      passwordHash: expect.not.stringMatching(password),
      phone: '+15551234567',
    });
    await expect(bcrypt.compare(password, savedInput.passwordHash)).resolves
      .toBe(true);
    expect(result.user).toEqual({
      id: 'user-id',
      fullName: 'Alex Customer',
      email: 'alex@example.com',
      phone: '+15551234567',
      role: UserRole.CUSTOMER,
      isActive: true,
    });
    expect(result.user).not.toHaveProperty('password');
  });

  it('rejects duplicate email addresses', async () => {
    usersService.findByEmail = jest
      .fn()
      .mockResolvedValue(createUser({ email: 'alex@example.com' }));

    await expect(
      authService.register({
        fullName: 'Alex Customer',
        email: 'alex@example.com',
        password: 'a-strong-password',
      } as RegisterDto),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(usersService.createCustomer).not.toHaveBeenCalled();
  });

  it('returns a signed token and safe profile on successful login', async () => {
    const passwordHash = await bcrypt.hash('a-strong-password', 4);
    const user = createUser({ password: passwordHash });
    usersService.findByEmail = jest.fn().mockResolvedValue(user);
    jwtService.signAsync = jest.fn().mockResolvedValue('signed-access-token');

    const result = await authService.login({
      email: ' ALEX@EXAMPLE.COM ',
      password: 'a-strong-password',
    } as LoginDto);

    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    expect(result).toEqual({
      accessToken: 'signed-access-token',
      tokenType: 'Bearer',
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isActive: true,
      },
    });
  });

  it('rejects an invalid password without issuing a token', async () => {
    const passwordHash = await bcrypt.hash('correct-password', 4);
    usersService.findByEmail = jest
      .fn()
      .mockResolvedValue(createUser({ password: passwordHash }));

    await expect(
      authService.login({
        email: 'alex@example.com',
        password: 'wrong-password',
      } as LoginDto),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwtService.signAsync).not.toHaveBeenCalled();
  });
});

function createUser(overrides: Partial<User> = {}): User {
  return Object.assign(new User(), {
    id: 'user-id',
    fullName: 'Alex Customer',
    email: 'alex@example.com',
    password: 'stored-hash',
    phone: '+15551234567',
    role: UserRole.CUSTOMER,
    isActive: true,
    ...overrides,
  });
}
