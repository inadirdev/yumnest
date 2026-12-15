import { ConfigService } from '@nestjs/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';
import { User, UserRole } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { Restaurant } from './entities/restaurant.entity';
import { RestaurantsController } from './restaurants.controller';
import { RestaurantsService } from './restaurants.service';

const TEST_SECRET = 'test-secret-for-restaurants-controller-spec';

describe('RestaurantsController', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;
  let restaurantsService: Pick<
    RestaurantsService,
    'findAll' | 'findMine' | 'findOne' | 'create' | 'update' | 'deactivate'
  >;
  let usersService: Pick<UsersService, 'findById'>;

  beforeEach(async () => {
    restaurantsService = {
      findAll: jest.fn<RestaurantsService['findAll']>(),
      findMine: jest.fn<RestaurantsService['findMine']>(),
      findOne: jest.fn<RestaurantsService['findOne']>(),
      create: jest.fn<RestaurantsService['create']>(),
      update: jest.fn<RestaurantsService['update']>(),
      deactivate: jest.fn<RestaurantsService['deactivate']>(),
    };
    usersService = {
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
      controllers: [RestaurantsController],
      providers: [
        JwtStrategy,
        JwtAuthGuard,
        RolesGuard,
        { provide: RestaurantsService, useValue: restaurantsService },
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
    jwtService = app.get(JwtService);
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

  it('serves the paginated list publicly', async () => {
    restaurantsService.findAll = jest.fn().mockResolvedValue({
      data: [],
      pagination: { page: 2, limit: 5, total: 0, totalPages: 0 },
    });
    restaurantsService.findOne = jest
      .fn()
      .mockResolvedValue(publicRestaurant());

    await request(app.getHttpServer())
      .get('/api/restaurants?search=Italian&page=2&limit=5')
      .expect(200)
      .expect({
        data: [],
        pagination: { page: 2, limit: 5, total: 0, totalPages: 0 },
      });

    expect(restaurantsService.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ search: 'Italian', page: 2, limit: 5 }),
    );

    await request(app.getHttpServer())
      .get('/api/restaurants/00000000-0000-4000-8000-000000000001')
      .expect(200);
    expect(restaurantsService.findOne).toHaveBeenCalledWith(
      '00000000-0000-4000-8000-000000000001',
    );
  });

  it('lists only the authenticated restaurant owner’s records, including inactive ones', async () => {
    const owner = createUser('restaurant-owner', UserRole.RESTAURANT);
    usersService.findById = jest.fn().mockResolvedValue(owner);
    restaurantsService.findMine = jest
      .fn()
      .mockResolvedValue([publicRestaurant({ isActive: false })]);
    const token = await createToken(owner, jwtService);

    await request(app.getHttpServer())
      .get('/api/restaurants/mine?ownerId=another-owner')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((response) => {
        expect(response.body).toHaveLength(1);
        expect(response.body[0].isActive).toBe(false);
        expect(response.body[0]).not.toHaveProperty('owner');
      });

    expect(restaurantsService.findMine).toHaveBeenCalledWith(owner.id);
  });

  it('restricts the owner restaurant list to authenticated RESTAURANT users', async () => {
    await request(app.getHttpServer()).get('/api/restaurants/mine').expect(401);

    for (const role of [UserRole.CUSTOMER, UserRole.ADMIN, UserRole.DELIVERY]) {
      const user = createUser(`${role.toLowerCase()}-id`, role);
      usersService.findById = jest.fn().mockResolvedValue(user);
      const token = await createToken(user, jwtService);

      await request(app.getHttpServer())
        .get('/api/restaurants/mine')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    }

    expect(restaurantsService.findMine).not.toHaveBeenCalled();
  });

  it('requires authentication and the RESTAURANT role for creation', async () => {
    await request(app.getHttpServer())
      .post('/api/restaurants')
      .send(validRestaurantInput())
      .expect(401);

    const customer = createUser('customer-id', UserRole.CUSTOMER);
    usersService.findById = jest.fn().mockResolvedValue(customer);
    const token = await createToken(customer, jwtService);

    await request(app.getHttpServer())
      .post('/api/restaurants')
      .set('Authorization', `Bearer ${token}`)
      .send(validRestaurantInput())
      .expect(403);

    expect(restaurantsService.create).not.toHaveBeenCalled();
  });

  it('rejects invalid input and attempts to supply an owner', async () => {
    const owner = createUser('restaurant-owner', UserRole.RESTAURANT);
    usersService.findById = jest.fn().mockResolvedValue(owner);
    const token = await createToken(owner, jwtService);

    await request(app.getHttpServer())
      .post('/api/restaurants')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validRestaurantInput(), name: '' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/restaurants')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validRestaurantInput(), phone: 'testing6460' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/restaurants')
      .set('Authorization', `Bearer ${token}`)
      .send({
        ...validRestaurantInput(),
        imageUrl: 'ftp://files.example.com/photo.jpg',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/restaurants')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validRestaurantInput(), ownerId: 'attacker-id' })
      .expect(400);

    await request(app.getHttpServer())
      .patch('/api/restaurants/00000000-0000-4000-8000-000000000001')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Yum Nest', ownerId: 'attacker-id' })
      .expect(400);

    expect(restaurantsService.create).not.toHaveBeenCalled();
    expect(restaurantsService.update).not.toHaveBeenCalled();
  });

  it('creates a restaurant using the authenticated user ID', async () => {
    const owner = createUser('restaurant-owner', UserRole.RESTAURANT);
    usersService.findById = jest.fn().mockResolvedValue(owner);
    const token = await createToken(owner, jwtService);
    restaurantsService.create = jest
      .fn()
      .mockResolvedValue(publicRestaurant());

    await request(app.getHttpServer())
      .post('/api/restaurants')
      .set('Authorization', `Bearer ${token}`)
      .send(validRestaurantInput())
      .expect(201)
      .expect((response) => {
        expect(response.body).not.toHaveProperty('owner');
      });

    expect(restaurantsService.create).toHaveBeenCalledWith(
      owner.id,
      expect.objectContaining({ name: 'Yum Nest' }),
    );
  });

  it('uses the authenticated user ID for patch and deactivation', async () => {
    const owner = createUser('restaurant-owner', UserRole.RESTAURANT);
    usersService.findById = jest.fn().mockResolvedValue(owner);
    const token = await createToken(owner, jwtService);
    restaurantsService.update = jest
      .fn()
      .mockResolvedValue(publicRestaurant({ name: 'Updated' }));
    restaurantsService.deactivate = jest
      .fn()
      .mockResolvedValue(publicRestaurant({ isActive: false }));

    await request(app.getHttpServer())
      .patch('/api/restaurants/00000000-0000-4000-8000-000000000001')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated' })
      .expect(200);

    await request(app.getHttpServer())
      .delete('/api/restaurants/00000000-0000-4000-8000-000000000001')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(restaurantsService.update).toHaveBeenCalledWith(
      '00000000-0000-4000-8000-000000000001',
      owner.id,
      expect.objectContaining({ name: 'Updated' }),
    );
    expect(restaurantsService.deactivate).toHaveBeenCalledWith(
      '00000000-0000-4000-8000-000000000001',
      owner.id,
    );
  });
});

async function createToken(
  user: User,
  jwtService: JwtService,
): Promise<string> {
  return jwtService.signAsync({
    sub: user.id,
    email: user.email,
    role: user.role,
  });
}

function validRestaurantInput() {
  return {
    name: ' Yum Nest ',
    cuisine: 'Fusion',
    address: '1 Main Street',
    city: 'Springfield',
  };
}

function publicRestaurant(
  overrides: Partial<Restaurant> = {},
): Restaurant {
  return Object.assign(new Restaurant(), {
    id: 'restaurant-id',
    name: 'Yum Nest',
    description: null,
    cuisine: 'Fusion',
    address: '1 Main Street',
    city: 'Springfield',
    phone: null,
    imageUrl: null,
    rating: '0.0',
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  });
}

function createUser(id: string, role: UserRole): User {
  return Object.assign(new User(), {
    id,
    fullName: 'Restaurant Owner',
    email: `${id}@example.com`,
    password: 'stored-hash',
    phone: null,
    role,
    isActive: true,
  });
}
