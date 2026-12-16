import {
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import {
  DeliveryAssignment,
  DeliveryStatus,
} from '../delivery/entities/delivery-assignment.entity';
import { MenuItem } from '../menu/entities/menu-item.entity';
import { Restaurant } from '../restaurants/entities/restaurant.entity';
import { UserRole } from '../users/entities/user.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderItem } from './entities/order-item.entity';
import { OrderStatusLog } from './entities/order-status-log.entity';
import { Order, OrderPaymentMethod } from './entities/order.entity';
import { Payment } from '../payments/entities/payment.entity';
import { DiscountType, Offer } from '../offers/entities/offer.entity';
import { OrderStatus } from './order-status.enum';
import { OrdersService } from './orders.service';

describe('OrdersService', () => {
  let ordersService: OrdersService;
  let manager: Record<string, jest.Mock>;
  let dataSource: { transaction: jest.Mock };
  let menuItemsQueryBuilder: Record<string, jest.Mock>;
  let restaurantQueryBuilder: Record<string, jest.Mock>;
  let restaurantIdQueryBuilder: Record<string, jest.Mock>;
  let assignmentQueryBuilder: Record<string, jest.Mock>;
  let paymentQueryBuilder: Record<string, jest.Mock>;
  let offerQueryBuilder: Record<string, jest.Mock>;
  let orderReadQueryBuilder: Record<string, jest.Mock>;
  let order: Order;
  let restaurant: Restaurant;
  let menuItems: MenuItem[];
  let assignment: DeliveryAssignment | null;
  let savedItemSequence: number;

  beforeEach(async () => {
    savedItemSequence = 0;
    order = createOrder();
    restaurant = createRestaurant();
    menuItems = [createMenuItem('menu-1', '10.25'), createMenuItem('menu-2', '3.10')];
    assignment = null;

    menuItemsQueryBuilder = {
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockImplementation(async () => menuItems),
    };
    restaurantQueryBuilder = {
      leftJoin: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockImplementation(async () => restaurant),
    };
    restaurantIdQueryBuilder = {
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({ restaurantId: 'restaurant-id' }),
    };
    assignmentQueryBuilder = {
      innerJoin: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockImplementation(async () => assignment),
    };
    paymentQueryBuilder = {
      innerJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getCount: jest.fn().mockResolvedValue(0),
    };
    offerQueryBuilder = {
      innerJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(
        Object.assign(new Offer(), {
          code: 'SAVE10',
          discountType: DiscountType.PERCENTAGE,
          discountValue: '10.00',
        }),
      ),
    };
    orderReadQueryBuilder = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      leftJoinAndMapMany: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
      getOne: jest.fn().mockResolvedValue(order),
    };
    manager = {
      findOne: jest.fn().mockImplementation(async (entity: unknown) =>
        entity === Restaurant ? restaurant : order,
      ),
      createQueryBuilder: jest.fn().mockImplementation((entity: unknown) => {
        if (entity === MenuItem) return menuItemsQueryBuilder;
        if (entity === Restaurant) return restaurantQueryBuilder;
        if (entity === DeliveryAssignment) return assignmentQueryBuilder;
        if (entity === Payment) return paymentQueryBuilder;
        if (entity === Offer) return offerQueryBuilder;
        if (entity === Order) return restaurantIdQueryBuilder;
        throw new Error('Unexpected entity query');
      }),
      create: jest.fn().mockImplementation((entity: unknown, values: object) => {
        const instance =
          entity === Order
            ? new Order()
            : entity === OrderItem
              ? new OrderItem()
              : new OrderStatusLog();
        return Object.assign(instance, values);
      }),
      save: jest.fn().mockImplementation(async (entity: unknown, value: unknown) => {
        const addGeneratedValues = (record: object) => {
          if (record instanceof Order) {
            record.id ||= 'order-id';
            record.createdAt ||= new Date('2026-01-01T00:00:00Z');
            record.updatedAt = new Date('2026-01-02T00:00:00Z');
          } else if (record instanceof OrderItem) {
            record.id ||= `saved-item-${++savedItemSequence}`;
          } else if (record instanceof OrderStatusLog) {
            record.id ||= 'status-log-id';
            record.changedAt ||= new Date('2026-01-01T00:00:00Z');
          }
          return record;
        };
        return Array.isArray(value)
          ? value.map(addGeneratedValues)
          : addGeneratedValues(value as object);
      }),
    };
    dataSource = {
      transaction: jest.fn(
        async (callback: (entityManager: EntityManager) => Promise<unknown>) =>
          callback(manager as unknown as EntityManager),
      ),
    };

    const app: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        {
          provide: getRepositoryToken(Order),
          useValue: { createQueryBuilder: () => orderReadQueryBuilder },
        },
        { provide: DataSource, useValue: dataSource },
      ],
    })
      .compile();
    ordersService = app.get<OrdersService>(OrdersService);
  });

  it('creates an order, lines and initial status log using database prices', async () => {
    const input = {
      restaurantId: 'restaurant-id',
      items: [
        {
          menuItemId: 'menu-1',
          quantity: 2,
          unitPrice: '0.01',
        },
        { menuItemId: 'menu-2', quantity: 1 },
      ],
      deliveryAddress: '  5 Main Street  ',
      contactPhone: '+1 (555) 123-4567',
    } as unknown as CreateOrderDto;

    const result = await ordersService.create('customer-id', input);

    expect(manager.save).toHaveBeenNthCalledWith(
      1,
      Order,
      expect.objectContaining({
        status: OrderStatus.PENDING,
        subtotal: '23.60',
        total: '23.60',
        deliveryAddress: '5 Main Street',
        contactPhone: '+1 (555) 123-4567',
        paymentMethod: OrderPaymentMethod.CASH_ON_DELIVERY,
      }),
    );
    expect(manager.save).toHaveBeenNthCalledWith(
      2,
      OrderItem,
      expect.arrayContaining([
        expect.objectContaining({
          menuItem: menuItems[0],
          quantity: 2,
          unitPrice: '10.25',
          subtotal: '20.50',
        }),
        expect.objectContaining({
          menuItem: menuItems[1],
          quantity: 1,
          unitPrice: '3.10',
          subtotal: '3.10',
        }),
      ]),
    );
    expect(manager.save).toHaveBeenNthCalledWith(
      3,
      OrderStatusLog,
      expect.objectContaining({
        status: OrderStatus.PENDING,
        note: 'Order placed',
      }),
    );
    expect(result.subtotal).toBe('23.60');
    expect(result.total).toBe('23.60');
  });

  it('does not let a restaurant process an online order before verified payment', async () => {
    order.paymentMethod = OrderPaymentMethod.ONLINE_CARD;

    await expect(
      ordersService.updateStatus(
        order.id,
        createUser('owner-id', UserRole.RESTAURANT),
        { status: OrderStatus.CONFIRMED },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(paymentQueryBuilder.getCount).toHaveBeenCalled();
  });

  it('recalculates the discounted total from database menu prices', async () => {
    const result = await ordersService.create('customer-id', {
      restaurantId: 'restaurant-id',
      items: [
        { menuItemId: 'menu-1', quantity: 2 },
        { menuItemId: 'menu-2', quantity: 1 },
      ],
      deliveryAddress: '5 Main Street',
      contactPhone: '+1 (555) 123-4567',
      offerCode: 'SAVE10',
    } as CreateOrderDto);

    expect(manager.save).toHaveBeenNthCalledWith(
      1,
      Order,
      expect.objectContaining({
        subtotal: '23.60',
        discount: '2.36',
        total: '21.24',
      }),
    );
    expect(result.discount).toBe('2.36');
    expect(result.total).toBe('21.24');
  });

  it('calculates customization prices from menu data and stores a snapshot', async () => {
    menuItems[0].customizationGroups = [
      {
        id: 'group-size',
        name: 'Size',
        minSelections: 1,
        maxSelections: 1,
        options: [
          {
            id: 'option-large',
            name: 'Large',
            price: '1.25',
            isAvailable: true,
          },
        ],
      },
    ];

    await ordersService.create('customer-id', {
      restaurantId: 'restaurant-id',
      items: [
        {
          menuItemId: 'menu-1',
          quantity: 2,
          customizations: [
            { groupId: 'group-size', optionIds: ['option-large'] },
          ],
        },
        { menuItemId: 'menu-2', quantity: 1 },
      ],
      deliveryAddress: '5 Main Street',
      contactPhone: '5551234567',
    });

    expect(manager.save).toHaveBeenNthCalledWith(
      1,
      Order,
      expect.objectContaining({ subtotal: '26.10', total: '26.10' }),
    );
    expect(manager.save).toHaveBeenNthCalledWith(
      2,
      OrderItem,
      expect.arrayContaining([
        expect.objectContaining({
          unitPrice: '11.50',
          subtotal: '23.00',
          selectedCustomizations: {
            groups: [
              {
                groupId: 'group-size',
                groupName: 'Size',
                options: [
                  {
                    optionId: 'option-large',
                    name: 'Large',
                    price: '1.25',
                  },
                ],
              },
            ],
          },
        }),
      ]),
    );
  });

  it('rejects invalid and unavailable customization selections', async () => {
    menuItems[0].customizationGroups = [
      {
        id: 'group-required',
        name: 'Required choice',
        minSelections: 1,
        maxSelections: 1,
        options: [
          {
            id: 'option-off',
            name: 'Unavailable',
            price: '2.00',
            isAvailable: false,
          },
        ],
      },
    ];

    await expect(
      ordersService.create('customer-id', {
        restaurantId: 'restaurant-id',
        items: [{ menuItemId: 'menu-1', quantity: 1 }],
        deliveryAddress: '5 Main Street',
        contactPhone: '5551234567',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      ordersService.create('customer-id', {
        restaurantId: 'restaurant-id',
        items: [
          {
            menuItemId: 'menu-1',
            quantity: 1,
            customizations: [
              { groupId: 'group-required', optionIds: ['option-off'] },
            ],
          },
        ],
        deliveryAddress: '5 Main Street',
        contactPhone: '5551234567',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(manager.save).not.toHaveBeenCalled();
  });

  it('does not save partial orders when a menu item is unavailable', async () => {
    menuItemsQueryBuilder.getMany.mockResolvedValue([menuItems[0]]);

    await expect(
      ordersService.create('customer-id', {
        restaurantId: 'restaurant-id',
        items: [
          { menuItemId: 'menu-1', quantity: 1 },
          { menuItemId: 'menu-2', quantity: 1 },
        ],
        deliveryAddress: '5 Main Street',
        contactPhone: '5551234567',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('rejects invalid quantities before starting a transaction', async () => {
    await expect(
      ordersService.create('customer-id', {
        restaurantId: 'restaurant-id',
        items: [{ menuItemId: 'menu-1', quantity: 0 }],
        deliveryAddress: '5 Main Street',
        contactPhone: '5551234567',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('rejects missing or invalid contact phone before starting a transaction', async () => {
    await expect(
      ordersService.create('customer-id', {
        restaurantId: 'restaurant-id',
        items: [{ menuItemId: 'menu-1', quantity: 1 }],
        deliveryAddress: '5 Main Street',
        contactPhone: '12',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('rejects a customer reading another customer order', async () => {
    orderReadQueryBuilder.getOne.mockResolvedValue(
      createOrder({ customer: createUser('another-customer', UserRole.CUSTOMER) }),
    );

    await expect(
      ordersService.findOne(
        'order-id',
        createUser('customer-id', UserRole.CUSTOMER),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns only chronologically ordered status history for order details', async () => {
    const placedAt = new Date('2026-01-01T10:00:00Z');
    const confirmedAt = new Date('2026-01-01T10:15:00Z');
    order = createOrder({
      status: OrderStatus.CONFIRMED,
      statusLogs: [
        Object.assign(new OrderStatusLog(), {
          id: 'log-confirmed',
          status: OrderStatus.CONFIRMED,
          note: 'private staff note',
          changedAt: confirmedAt,
        }),
        Object.assign(new OrderStatusLog(), {
          id: 'log-placed',
          status: OrderStatus.PENDING,
          note: 'internal order note',
          changedAt: placedAt,
        }),
      ],
    });
    orderReadQueryBuilder.getOne.mockResolvedValue(order);

    const result = await ordersService.findOne(
      'order-id',
      createUser('customer-id', UserRole.CUSTOMER),
    );

    expect(orderReadQueryBuilder.leftJoinAndMapMany).toHaveBeenCalledWith(
      'order.statusLogs',
      'order.statusLogs',
      'statusLog',
    );
    expect(orderReadQueryBuilder.addSelect).toHaveBeenCalledWith([
      'statusLog.id',
      'statusLog.status',
      'statusLog.changedAt',
    ]);
    expect(orderReadQueryBuilder.orderBy).toHaveBeenLastCalledWith(
      'statusLog.changedAt',
      'ASC',
    );
    expect(result.statusHistory).toEqual([
      { status: OrderStatus.PENDING, changedAt: placedAt },
      { status: OrderStatus.CONFIRMED, changedAt: confirmedAt },
    ]);
    expect(result.statusHistory[0]).not.toHaveProperty('note');
    expect(result).not.toHaveProperty('statusLogs');
  });

  it('rejects restaurant status updates for another restaurant owner', async () => {
    restaurant = createRestaurant({
      owner: createUser('another-owner', UserRole.RESTAURANT),
    });

    await expect(
      ordersService.updateStatus(
        'order-id',
        createUser('wrong-owner', UserRole.RESTAURANT),
        { status: OrderStatus.CONFIRMED },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('updates delivery workflow and writes a status log for the assigned courier', async () => {
    order = createOrder({ status: OrderStatus.READY });
    assignment = Object.assign(new DeliveryAssignment(), {
      id: 'assignment-id',
      order: { id: order.id },
      deliveryPerson: createUser('courier-id', UserRole.DELIVERY),
      status: DeliveryStatus.ASSIGNED,
      assignedAt: new Date('2026-01-01T00:00:00Z'),
      pickedUpAt: null,
      deliveredAt: null,
    });

    const result = await ordersService.updateStatus(
      order.id,
      createUser('courier-id', UserRole.DELIVERY),
      { status: OrderStatus.OUT_FOR_DELIVERY },
    );

    expect(manager.save).toHaveBeenNthCalledWith(
      1,
      DeliveryAssignment,
      expect.objectContaining({ status: DeliveryStatus.PICKED_UP }),
    );
    expect(manager.save).toHaveBeenNthCalledWith(
      2,
      Order,
      expect.objectContaining({ status: OrderStatus.OUT_FOR_DELIVERY }),
    );
    expect(manager.save).toHaveBeenNthCalledWith(
      3,
      OrderStatusLog,
      expect.objectContaining({ status: OrderStatus.OUT_FOR_DELIVERY }),
    );
    expect(result.status).toBe(OrderStatus.OUT_FOR_DELIVERY);
  });

  it('records delivery completion and updates the assigned courier status', async () => {
    order = createOrder({ status: OrderStatus.OUT_FOR_DELIVERY });
    assignment = Object.assign(new DeliveryAssignment(), {
      id: 'assignment-id',
      order: { id: order.id },
      deliveryPerson: createUser('courier-id', UserRole.DELIVERY),
      status: DeliveryStatus.PICKED_UP,
      assignedAt: new Date('2026-01-01T00:00:00Z'),
      pickedUpAt: new Date('2026-01-01T01:00:00Z'),
      deliveredAt: null,
    });

    const result = await ordersService.updateStatus(
      order.id,
      createUser('courier-id', UserRole.DELIVERY),
      { status: OrderStatus.DELIVERED },
    );

    expect(manager.save).toHaveBeenNthCalledWith(
      1,
      DeliveryAssignment,
      expect.objectContaining({
        status: DeliveryStatus.DELIVERED,
        deliveredAt: expect.any(Date),
      }),
    );
    expect(manager.save).toHaveBeenNthCalledWith(
      2,
      Order,
      expect.objectContaining({ status: OrderStatus.DELIVERED }),
    );
    expect(manager.save).toHaveBeenNthCalledWith(
      3,
      OrderStatusLog,
      expect.objectContaining({ status: OrderStatus.DELIVERED }),
    );
    expect(result.status).toBe(OrderStatus.DELIVERED);
  });
});

function createOrder(overrides: Partial<Order> = {}): Order {
  return Object.assign(new Order(), {
    id: 'order-id',
    customer: createUser('customer-id', UserRole.CUSTOMER),
    restaurant: createRestaurant(),
    orderNumber: 'ORD-test',
    status: OrderStatus.PENDING,
    subtotal: '13.35',
    deliveryFee: '0.00',
    discount: '0.00',
    total: '13.35',
    deliveryAddress: '5 Main Street',
    specialInstructions: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    items: [],
    ...overrides,
  });
}

function createRestaurant(overrides: Partial<Restaurant> = {}): Restaurant {
  return Object.assign(new Restaurant(), {
    id: 'restaurant-id',
    owner: createUser('restaurant-owner', UserRole.RESTAURANT),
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

function createMenuItem(id: string, price: string): MenuItem {
  return Object.assign(new MenuItem(), {
    id,
    restaurant: createRestaurant(),
    category: { id: 'category-id', name: 'Mains', isActive: true },
    name: `Item ${id}`,
    description: null,
    price,
    imageUrl: null,
    preparationTime: 15,
    isAvailable: true,
    dietaryTags: [],
    customizationGroups: [],
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  });
}

function createUser(id: string, role: UserRole): AuthenticatedUser {
  return {
    id,
    fullName: 'Test User',
    email: `${id}@example.com`,
    phone: null,
    role,
    isActive: true,
  };
}
