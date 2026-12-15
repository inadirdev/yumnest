import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { User, UserRole } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { JwtStrategy } from './strategies/jwt.strategy';

const TEST_SECRET = 'test-secret-for-auth-controller-spec';

describe('AuthController', () => {
  let app: INestApplication<App>;
  let usersService: Pick<
    UsersService,
    'findByEmail' | 'createCustomer' | 'findById'
  >;

  beforeEach(async () => {
    usersService = {
      findByEmail: jest.fn<UsersService['findByEmail']>(),
      createCustomer: jest.fn<UsersService['createCustomer']>(),
      findById: jest.fn<UsersService['findById']>(),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        PassportModule.register({ defaultStrategy: 'jwt' }),
        JwtModule.register({
          secret: TEST_SECRET,
          signOptions: { expiresIn: '10m' },
        }),
      ],
      controllers: [AuthController],
      providers: [
        AuthService,
        JwtStrategy,
        JwtAuthGuard,
        { provide: UsersService, useValue: usersService },
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: (key: string) => {
              if (key !== 'JWT_SECRET') {
                throw new Error(`Unexpected config key: ${key}`);
              }
              return TEST_SECRET;
            },
          },
        },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('requires a JWT and returns only the active user profile', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);

    const user = createUser();
    usersService.findById = jest.fn().mockResolvedValue(user);
    const token = await app.get(JwtService).signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    const response = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toEqual({
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isActive: true,
    });
    expect(response.body).not.toHaveProperty('password');
  });

  it('rejects a phone number that is not a phone number', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'Alex Customer',
        email: 'alex@example.com',
        password: 'a-strong-password',
        phone: 'testing6460',
      })
      .expect(400);

    expect(usersService.createCustomer).not.toHaveBeenCalled();
  });

  it('rejects public registration attempts to set a role', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'Alex Customer',
        email: 'alex@example.com',
        password: 'a-strong-password',
        role: 'ADMIN',
      })
      .expect(400);

    expect(usersService.createCustomer).not.toHaveBeenCalled();
  });
});

function createUser(): User {
  return Object.assign(new User(), {
    id: 'user-id',
    fullName: 'Alex Customer',
    email: 'alex@example.com',
    password: 'stored-password-hash',
    phone: '+15551234567',
    role: UserRole.CUSTOMER,
    isActive: true,
  });
}
