import { ConfigService } from '@nestjs/config';
import {
  INestApplication,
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
import { OrderStatus } from './order-status.enum';
import { OrdersController } from './orders.controller';
import {
  OrdersService,
  PublicOrderDetail,
} from './orders.service';

const TEST_SECRET = 'test-secret-for-orders-controller-spec';
const ORDER_ID = '00000000-0000-4000-8000-000000000001';
const RESTAURANT_ID = '00000000-0000-4000-8000-000000000002';
const MENU_ITEM_ID = '00000000-0000-4000-8000-000000000003';

describe('OrdersController', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;
  let ordersService: Pick<
    OrdersService,
    | 'create'
    | 'findMyOrders'
    | 'findRestaurantOrders'
    | 'findByOrderNumber'
    | 'findOne'
    | 'updateStatus'
  >;
  let usersService: Pick<UsersService, 'findById'>;

  beforeEach(async () => {
    ordersService = {
      create: jest.fn<OrdersService['create']>(),
      findMyOrders: jest.fn<OrdersService['findMyOrders']>(),
      findRestaurantOrders: jest.fn<OrdersService['findRestaurantOrders']>(),
      findByOrderNumber: jest.fn<OrdersService['findByOrderNumber']>(),
      findOne: jest.fn<OrdersService['findOne']>(),
      updateStatus: jest.fn<OrdersService['updateStatus']>(),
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
      controllers: [OrdersController],
      providers: [
        JwtStrategy,
        JwtAuthGuard,
        RolesGuard,
        { provide: OrdersService, useValue: ordersService },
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

  it('requires an authenticated CUSTOMER to place an order', async () => {
    await request(app.getHttpServer())
      .post('/api/orders')
      .send(validOrderInput())
      .expect(401);

    const restaurantUser = createUser('restaurant-owner', UserRole.RESTAURANT);
    usersService.findById = jest.fn().mockResolvedValue(restaurantUser);
    const token = await createToken(restaurantUser, jwtService);

    await request(app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send(validOrderInput())
      .expect(403);

    expect(ordersService.create).not.toHaveBeenCalled();
  });

  it('validates quantities and prevents client-supplied prices', async () => {
    const customer = createUser('customer-id', UserRole.CUSTOMER);
    usersService.findById = jest.fn().mockResolvedValue(customer);
    const token = await createToken(customer, jwtService);

    await request(app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        ...validOrderInput(),
        items: [{ menuItemId: MENU_ITEM_ID, quantity: -1 }],
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        ...validOrderInput(),
        items: [
          { menuItemId: MENU_ITEM_ID, quantity: 1, unitPrice: '0.01' },
        ],
      })
      .expect(400);

    expect(ordersService.create).not.toHaveBeenCalled();
  });

  it('places an order using the authenticated customer ID', async () => {
    const customer = createUser('customer-id', UserRole.CUSTOMER);
    usersService.findById = jest.fn().mockResolvedValue(customer);
    const token = await createToken(customer, jwtService);
    ordersService.create = jest.fn().mockResolvedValue(publicOrder());

    const response = await request(app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send(validOrderInput())
      .expect(201);

    expect(ordersService.create).toHaveBeenCalledWith(
      customer.id,
      expect.objectContaining({ restaurantId: RESTAURANT_ID }),
    );
    expect(response.body).not.toHaveProperty('customer.password');
  });

  it('scopes the customer order list and individual reads to the JWT user', async () => {
    const customer = createUser('customer-id', UserRole.CUSTOMER);
    usersService.findById = jest.fn().mockResolvedValue(customer);
    const token = await createToken(customer, jwtService);
    ordersService.findMyOrders = jest.fn().mockResolvedValue([publicOrder()]);
    ordersService.findOne = jest.fn().mockResolvedValue(publicOrder());

    await request(app.getHttpServer())
      .get('/api/orders/my')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    await request(app.getHttpServer())
      .get(`/api/orders/${ORDER_ID}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(ordersService.findMyOrders).toHaveBeenCalledWith(customer.id);
    expect(ordersService.findOne).toHaveBeenCalledWith(
      ORDER_ID,
      expect.objectContaining({ id: customer.id }),
    );
  });

  it('tracks a customer order by its order ID and rejects a malformed ID', async () => {
    const customer = createUser('customer-id', UserRole.CUSTOMER);
    usersService.findById = jest.fn().mockResolvedValue(customer);
    const token = await createToken(customer, jwtService);
    const orderNumber = 'ORD-00000000-0000-4000-8000-000000000099';
    ordersService.findByOrderNumber = jest
      .fn()
      .mockResolvedValue(publicOrder());

    await request(app.getHttpServer())
      .get('/api/orders/track')
      .set('Authorization', `Bearer ${token}`)
      .query({ orderNumber: 'not-an-order' })
      .expect(400);

    const response = await request(app.getHttpServer())
      .get('/api/orders/track')
      .set('Authorization', `Bearer ${token}`)
      .query({ orderNumber: `#${orderNumber.toUpperCase()}` })
      .expect(200);

    expect(ordersService.findByOrderNumber).toHaveBeenCalledWith(
      orderNumber,
      expect.objectContaining({ id: customer.id }),
    );
    expect(response.body.orderNumber).toBe('ORD-test');
  });

  it('lists the signed-in restaurant orders and rejects a customer', async () => {
    const customer = createUser('customer-id', UserRole.CUSTOMER);
    usersService.findById = jest.fn().mockResolvedValue(customer);
    const customerToken = await createToken(customer, jwtService);

    await request(app.getHttpServer())
      .get('/api/orders/restaurant')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);

    const owner = createUser('restaurant-owner', UserRole.RESTAURANT);
    usersService.findById = jest.fn().mockResolvedValue(owner);
    const ownerToken = await createToken(owner, jwtService);
    ordersService.findRestaurantOrders = jest.fn().mockResolvedValue([]);

    await request(app.getHttpServer())
      .get('/api/orders/restaurant')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    expect(ordersService.findRestaurantOrders).toHaveBeenCalledWith(owner.id);
  });

  it('allows status updates only for restaurant, admin, and delivery roles', async () => {
    const customer = createUser('customer-id', UserRole.CUSTOMER);
    usersService.findById = jest.fn().mockResolvedValue(customer);
    const customerToken = await createToken(customer, jwtService);

    await request(app.getHttpServer())
      .patch(`/api/orders/${ORDER_ID}/status`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ status: OrderStatus.CONFIRMED })
      .expect(403);

    const owner = createUser('restaurant-owner', UserRole.RESTAURANT);
    usersService.findById = jest.fn().mockResolvedValue(owner);
    const ownerToken = await createToken(owner, jwtService);
    ordersService.updateStatus = jest.fn().mockResolvedValue({
      id: ORDER_ID,
      orderNumber: 'ORD-test',
      status: OrderStatus.CONFIRMED,
      updatedAt: new Date('2026-01-02T00:00:00Z'),
    });

    await request(app.getHttpServer())
      .patch(`/api/orders/${ORDER_ID}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: OrderStatus.CONFIRMED })
      .expect(200);

    expect(ordersService.updateStatus).toHaveBeenCalledWith(
      ORDER_ID,
      expect.objectContaining({ id: owner.id }),
      expect.objectContaining({ status: OrderStatus.CONFIRMED }),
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

function validOrderInput() {
  return {
    restaurantId: RESTAURANT_ID,
    items: [{ menuItemId: MENU_ITEM_ID, quantity: 2 }],
    deliveryAddress: '5 Main Street',
    contactPhone: '5551234567',
  };
}

function publicOrder(): PublicOrderDetail {
  return {
    id: ORDER_ID,
    orderNumber: 'ORD-test',
    status: OrderStatus.PENDING,
    subtotal: '25.00',
    deliveryFee: '0.00',
    discount: '0.00',
    total: '25.00',
    deliveryAddress: '5 Main Street',
    specialInstructions: null,
    restaurant: {
      id: RESTAURANT_ID,
      name: 'Yum Nest',
      cuisine: 'Fusion',
      city: 'Springfield',
    },
    items: [],
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    statusHistory: [],
  };
}

function createUser(id: string, role: UserRole): User {
  return Object.assign(new User(), {
    id,
    fullName: 'Test User',
    email: `${id}@example.com`,
    password: 'stored-hash',
    phone: null,
    role,
    isActive: true,
  });
}
