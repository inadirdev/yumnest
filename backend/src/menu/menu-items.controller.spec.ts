import { ConfigService } from '@nestjs/config';
import {
  ForbiddenException,
  INestApplication,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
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
import { MenuItemsController } from './menu-items.controller';
import { MenuItemsService, PublicMenuItem } from './menu-items.service';

const TEST_SECRET = 'test-secret-for-menu-items-controller-spec';
const RESTAURANT_ID = '00000000-0000-4000-8000-000000000001';
const CATEGORY_ID = '00000000-0000-4000-8000-000000000002';
const MENU_ITEM_ID = '00000000-0000-4000-8000-000000000003';

describe('MenuItemsController', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;
  let menuItemsService: Pick<
    MenuItemsService,
    | 'findAll'
    | 'findAllForRestaurant'
    | 'findOne'
    | 'create'
    | 'update'
    | 'deactivate'
  >;
  let usersService: Pick<UsersService, 'findById'>;

  beforeEach(async () => {
    menuItemsService = {
      findAll: jest.fn<MenuItemsService['findAll']>(),
      findAllForRestaurant: jest.fn<
        MenuItemsService['findAllForRestaurant']
      >(),
      findOne: jest.fn<MenuItemsService['findOne']>(),
      create: jest.fn<MenuItemsService['create']>(),
      update: jest.fn<MenuItemsService['update']>(),
      deactivate: jest.fn<MenuItemsService['deactivate']>(),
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
      controllers: [MenuItemsController],
      providers: [
        JwtStrategy,
        JwtAuthGuard,
        RolesGuard,
        { provide: MenuItemsService, useValue: menuItemsService },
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

  it('serves available menu items publicly with filters and pagination', async () => {
    menuItemsService.findAll = jest.fn().mockResolvedValue({
      data: [publicMenuItem()],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    const response = await request(app.getHttpServer())
      .get(
        `/api/menu-items?restaurantId=${RESTAURANT_ID}&categoryId=${CATEGORY_ID}&search=noodles&page=1&limit=10`,
      )
      .expect(200);

    expect(menuItemsService.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        restaurantId: RESTAURANT_ID,
        categoryId: CATEGORY_ID,
        search: 'noodles',
        page: 1,
        limit: 10,
      }),
    );
    expect(response.body.data[0].category.name).toBe('Noodles');
    expect(response.body.data[0]).not.toHaveProperty('restaurant.owner');
  });

  it('returns 404 for an unavailable menu item', async () => {
    menuItemsService.findOne = jest
      .fn()
      .mockRejectedValue(new NotFoundException('Menu item not found'));

    await request(app.getHttpServer())
      .get(`/api/menu-items/${MENU_ITEM_ID}`)
      .expect(404);
  });

  it('lists every menu item for the authenticated owner’s restaurant', async () => {
    const owner = createUser('restaurant-owner', UserRole.RESTAURANT);
    usersService.findById = jest.fn().mockResolvedValue(owner);
    const token = await createToken(owner, jwtService);
    menuItemsService.findAllForRestaurant = jest
      .fn()
      .mockResolvedValue([publicMenuItem({ isAvailable: false })]);

    await request(app.getHttpServer())
      .get(`/api/menu-items/manage?restaurantId=${RESTAURANT_ID}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((response) => {
        expect(response.body[0].isAvailable).toBe(false);
        expect(response.body[0].customizationGroups).toEqual([]);
        expect(response.body[0]).not.toHaveProperty('restaurant.owner');
      });

    expect(menuItemsService.findAllForRestaurant).toHaveBeenCalledWith(
      owner.id,
      RESTAURANT_ID,
    );
  });

  it('requires a restaurant ID and restricts menu management reads by role', async () => {
    await request(app.getHttpServer())
      .get('/api/menu-items/manage')
      .expect(401);

    const owner = createUser('restaurant-owner', UserRole.RESTAURANT);
    usersService.findById = jest.fn().mockResolvedValue(owner);
    const ownerToken = await createToken(owner, jwtService);
    await request(app.getHttpServer())
      .get('/api/menu-items/manage')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(400);

    for (const role of [UserRole.CUSTOMER, UserRole.ADMIN, UserRole.DELIVERY]) {
      const user = createUser(`${role.toLowerCase()}-id`, role);
      usersService.findById = jest.fn().mockResolvedValue(user);
      const token = await createToken(user, jwtService);

      await request(app.getHttpServer())
        .get(`/api/menu-items/manage?restaurantId=${RESTAURANT_ID}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    }

    expect(menuItemsService.findAllForRestaurant).not.toHaveBeenCalled();
  });

  it('rejects menu management reads for restaurants owned by someone else', async () => {
    const owner = createUser('restaurant-owner', UserRole.RESTAURANT);
    usersService.findById = jest.fn().mockResolvedValue(owner);
    const token = await createToken(owner, jwtService);
    menuItemsService.findAllForRestaurant = jest
      .fn()
      .mockRejectedValue(new ForbiddenException('Forbidden'));

    await request(app.getHttpServer())
      .get(`/api/menu-items/manage?restaurantId=${RESTAURANT_ID}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    expect(menuItemsService.findAllForRestaurant).toHaveBeenCalledWith(
      owner.id,
      RESTAURANT_ID,
    );
  });

  it('requires authentication and the RESTAURANT role for mutations', async () => {
    await request(app.getHttpServer())
      .post('/api/menu-items')
      .send(validMenuItemInput())
      .expect(401);

    const customer = createUser('customer-id', UserRole.CUSTOMER);
    usersService.findById = jest.fn().mockResolvedValue(customer);
    const token = await createToken(customer, jwtService);

    await request(app.getHttpServer())
      .post('/api/menu-items')
      .set('Authorization', `Bearer ${token}`)
      .send(validMenuItemInput())
      .expect(403);

    expect(menuItemsService.create).not.toHaveBeenCalled();
  });

  it('rejects invalid IDs, invalid fields, and owner data from the request', async () => {
    const owner = createUser('restaurant-owner', UserRole.RESTAURANT);
    usersService.findById = jest.fn().mockResolvedValue(owner);
    const token = await createToken(owner, jwtService);

    await request(app.getHttpServer())
      .post('/api/menu-items')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validMenuItemInput(), categoryId: 'not-a-uuid' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/menu-items')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validMenuItemInput(), price: '-1.00' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/menu-items')
      .set('Authorization', `Bearer ${token}`)
      .send({
        ...validMenuItemInput(),
        imageUrl: 'ftp://files.example.com/photo.jpg',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/menu-items')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validMenuItemInput(), ownerId: 'attacker-id' })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/api/menu-items/${MENU_ITEM_ID}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated', restaurantId: RESTAURANT_ID })
      .expect(400);

    expect(menuItemsService.create).not.toHaveBeenCalled();
    expect(menuItemsService.update).not.toHaveBeenCalled();
  });

  it('creates an item using the authenticated owner ID', async () => {
    const owner = createUser('restaurant-owner', UserRole.RESTAURANT);
    usersService.findById = jest.fn().mockResolvedValue(owner);
    const token = await createToken(owner, jwtService);
    menuItemsService.create = jest
      .fn()
      .mockResolvedValue(publicMenuItem());
    const input = {
      ...validMenuItemInput(),
      name: '  Noodle Bowl  ',
    };

    const response = await request(app.getHttpServer())
      .post('/api/menu-items')
      .set('Authorization', `Bearer ${token}`)
      .send(input)
      .expect(201);

    expect(menuItemsService.create).toHaveBeenCalledWith(
      owner.id,
      expect.objectContaining({
        restaurantId: RESTAURANT_ID,
        categoryId: CATEGORY_ID,
        name: 'Noodle Bowl',
        price: '12.5',
      }),
    );
    expect(response.body).not.toHaveProperty('restaurant.owner');
  });

  it('uses the authenticated owner ID for updates and soft deletion', async () => {
    const owner = createUser('restaurant-owner', UserRole.RESTAURANT);
    usersService.findById = jest.fn().mockResolvedValue(owner);
    const token = await createToken(owner, jwtService);
    menuItemsService.update = jest
      .fn()
      .mockResolvedValue(publicMenuItem({ name: 'Updated Noodles' }));
    menuItemsService.deactivate = jest
      .fn()
      .mockResolvedValue(publicMenuItem({ isAvailable: false }));

    await request(app.getHttpServer())
      .patch(`/api/menu-items/${MENU_ITEM_ID}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated Noodles' })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/menu-items/${MENU_ITEM_ID}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(menuItemsService.update).toHaveBeenCalledWith(
      MENU_ITEM_ID,
      owner.id,
      expect.objectContaining({ name: 'Updated Noodles' }),
    );
    expect(menuItemsService.deactivate).toHaveBeenCalledWith(
      MENU_ITEM_ID,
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

function validMenuItemInput() {
  return {
    restaurantId: RESTAURANT_ID,
    categoryId: CATEGORY_ID,
    name: 'Noodle Bowl',
    price: 12.5,
    preparationTime: 15,
    isAvailable: true,
  };
}

function publicMenuItem(
  overrides: Partial<PublicMenuItem> = {},
): PublicMenuItem {
  return {
    id: MENU_ITEM_ID,
    restaurantId: RESTAURANT_ID,
    restaurant: { id: RESTAURANT_ID, name: 'Yum Nest' },
    categoryId: CATEGORY_ID,
    category: {
      id: CATEGORY_ID,
      name: 'Noodles',
      description: 'Noodle dishes',
      imageUrl: null,
    },
    name: 'Noodle Bowl',
    description: 'Fresh noodles',
    price: '12.50',
    imageUrl: null,
    preparationTime: 15,
    isAvailable: true,
    dietaryTags: ['vegetarian'],
    customizationGroups: [],
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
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
