import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { EntityManager } from 'typeorm';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { Order } from '../orders/entities/order.entity';
import { OrderPaymentMethod } from '../orders/entities/order.entity';
import { OrderStatus } from '../orders/order-status.enum';
import { OrdersService } from '../orders/orders.service';
import { Payment } from '../payments/entities/payment.entity';
import { Restaurant } from '../restaurants/entities/restaurant.entity';
import { User, UserRole } from '../users/entities/user.entity';
import {
  DeliveryAssignment,
  DeliveryStatus,
} from './entities/delivery-assignment.entity';
import { DeliveryService } from './delivery.service';

describe('DeliveryService', () => {
  let deliveryService: DeliveryService;
  let manager: Record<string, jest.Mock>;
  let dataSource: { transaction: jest.Mock };
  let ordersService: { updateStatusInTransaction: jest.Mock };
  let restaurantIdQuery: Record<string, jest.Mock>;
  let restaurantQuery: Record<string, jest.Mock>;
  let deliveryPersonQuery: Record<string, jest.Mock>;
  let assignmentQuery: Record<string, jest.Mock>;
  let assignmentReadQuery: Record<string, jest.Mock>;
  let order: Order;
  let restaurant: Restaurant;
  let deliveryPerson: User;
  let assignment: DeliveryAssignment;

  beforeEach(async () => {
    order = Object.assign(new Order(), {
      id: 'order-id',
      orderNumber: 'ORD-test',
      status: OrderStatus.READY,
      deliveryAddress: '5 Main Street',
      specialInstructions: null,
      total: '12.50',
      items: [],
    });
    restaurant = Object.assign(new Restaurant(), {
      id: 'restaurant-id',
      owner: { id: 'owner-id' },
      name: 'Yum Nest',
      cuisine: 'Fusion',
      city: 'Springfield',
      address: '1 Main Street',
      phone: null,
    });
    order.restaurant = restaurant;
    deliveryPerson = Object.assign(new User(), {
      id: 'courier-id',
      role: UserRole.DELIVERY,
      isActive: true,
    });
    assignment = Object.assign(new DeliveryAssignment(), {
      id: 'assignment-id',
      order,
      deliveryPerson,
      status: DeliveryStatus.ASSIGNED,
      assignedAt: new Date('2026-01-01T00:00:00Z'),
      pickedUpAt: null,
      deliveredAt: null,
    });

    restaurantIdQuery = queryBuilder({
      getRawOne: jest.fn().mockResolvedValue({ restaurantId: restaurant.id }),
    });
    restaurantQuery = queryBuilder({
      getOne: jest.fn().mockResolvedValue(restaurant),
    });
    deliveryPersonQuery = queryBuilder({
      getOne: jest.fn().mockResolvedValue(deliveryPerson),
    });
    assignmentQuery = queryBuilder({
      getOne: jest.fn().mockResolvedValue(null),
      getRawOne: jest.fn().mockResolvedValue({
        orderId: order.id,
        deliveryPersonId: deliveryPerson.id,
      }),
    });
    assignmentReadQuery = queryBuilder({
      getOne: jest.fn().mockResolvedValue(assignment),
      getMany: jest.fn().mockResolvedValue([assignment]),
    });
    manager = {
      findOne: jest.fn().mockImplementation(async (entity: unknown) => {
        if (entity === Order) return order;
        if (entity === User) return deliveryPerson;
        if (entity === Payment) return null;
        return assignment;
      }),
      createQueryBuilder: jest.fn().mockImplementation((entity: unknown) => {
        if (entity === Order) return restaurantIdQuery;
        if (entity === Restaurant) return restaurantQuery;
        if (entity === User) return deliveryPersonQuery;
        if (entity === DeliveryAssignment) return assignmentQuery;
        throw new Error('Unexpected entity query');
      }),
      create: jest.fn().mockImplementation(
        (_entity: unknown, values: object) =>
          Object.assign(new DeliveryAssignment(), values),
      ),
      save: jest.fn().mockImplementation(
        async (_entity: unknown, value: DeliveryAssignment) => {
          value.id ||= 'assignment-id';
          value.assignedAt ||= new Date('2026-01-01T00:00:00Z');
          return value;
        },
      ),
    };
    dataSource = {
      transaction: jest.fn(
        async (callback: (entityManager: EntityManager) => Promise<unknown>) =>
          callback(manager as unknown as EntityManager),
      ),
    };
    ordersService = {
      updateStatusInTransaction: jest.fn(
        async (
          _transactionManager: EntityManager,
          _orderId: string,
          _user: AuthenticatedUser,
          input: { status: OrderStatus },
        ) => {
          order.status = input.status;
          if (input.status === OrderStatus.OUT_FOR_DELIVERY) {
            assignment.status = DeliveryStatus.PICKED_UP;
            assignment.pickedUpAt = new Date();
          } else if (input.status === OrderStatus.DELIVERED) {
            assignment.status = DeliveryStatus.DELIVERED;
            assignment.deliveredAt = new Date();
          } else if (input.status === OrderStatus.CANCELLED) {
            assignment.status = DeliveryStatus.CANCELLED;
          }
          return {
            id: order.id,
            orderNumber: order.orderNumber,
            status: order.status,
            updatedAt: new Date(),
          };
        },
      ),
    };

    const app: TestingModule = await Test.createTestingModule({
      providers: [
        DeliveryService,
        {
          provide: getRepositoryToken(DeliveryAssignment),
          useValue: { createQueryBuilder: () => assignmentReadQuery },
        },
        {
          provide: getRepositoryToken(User),
          useValue: { createQueryBuilder: jest.fn() },
        },
        {
          provide: getRepositoryToken(Order),
          useValue: { createQueryBuilder: jest.fn() },
        },
        { provide: getDataSourceToken(), useValue: dataSource },
        { provide: OrdersService, useValue: ordersService },
      ],
    }).compile();
    deliveryService = app.get<DeliveryService>(DeliveryService);
  });

  it('creates an assignment for a ready order owned by the restaurant user', async () => {
    const result = await deliveryService.createAssignment(
      makeUser('owner-id', UserRole.RESTAURANT),
      { orderId: order.id, deliveryPersonId: deliveryPerson.id },
    );

    expect(manager.save).toHaveBeenCalledWith(
      DeliveryAssignment,
      expect.objectContaining({ status: DeliveryStatus.ASSIGNED }),
    );
    expect(result.order.restaurant.id).toBe(restaurant.id);
  });

  it('rejects duplicate assignments', async () => {
    assignmentQuery.getOne.mockResolvedValue(assignment);

    await expect(
      deliveryService.createAssignment(makeUser('admin-id', UserRole.ADMIN), {
        orderId: order.id,
        deliveryPersonId: deliveryPerson.id,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('rejects assignment creation by a different restaurant owner', async () => {
    await expect(
      deliveryService.createAssignment(
        makeUser('wrong-owner', UserRole.RESTAURANT),
        { orderId: order.id, deliveryPersonId: deliveryPerson.id },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('rejects orders that are not ready', async () => {
    order.status = OrderStatus.PREPARING;

    await expect(
      deliveryService.createAssignment(makeUser('admin-id', UserRole.ADMIN), {
        orderId: order.id,
        deliveryPersonId: deliveryPerson.id,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('lets a delivery rider accept an unassigned ready order', async () => {
    const result = await deliveryService.acceptAvailableOrder(
      order.id,
      makeUser(deliveryPerson.id, UserRole.DELIVERY),
    );

    expect(manager.save).toHaveBeenCalledWith(
      DeliveryAssignment,
      expect.objectContaining({
        order,
        deliveryPerson,
        status: DeliveryStatus.ASSIGNED,
      }),
    );
    expect(result.status).toBe(DeliveryStatus.ASSIGNED);
  });

  it('prevents a rider from accepting an unpaid online order', async () => {
    order.paymentMethod = OrderPaymentMethod.ONLINE_CARD;

    await expect(
      deliveryService.acceptAvailableOrder(
        order.id,
        makeUser(deliveryPerson.id, UserRole.DELIVERY),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a delivery that already has an assignment', async () => {
    assignmentQuery.getOne.mockResolvedValue(assignment);

    await expect(
      deliveryService.acceptAvailableOrder(
        order.id,
        makeUser(deliveryPerson.id, UserRole.DELIVERY),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('does not make dine-in orders available to delivery riders', async () => {
    order.table = { id: 'table-id' } as Order['table'];

    await expect(
      deliveryService.acceptAvailableOrder(
        order.id,
        makeUser(deliveryPerson.id, UserRole.DELIVERY),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('prevents a different courier from reading an assignment', async () => {
    await expect(
      deliveryService.findAssignment(
        assignment.id,
        makeUser('another-courier', UserRole.DELIVERY),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('synchronizes pickup status for the assigned delivery person', async () => {
    const result = await deliveryService.updateAssignmentStatus(
      assignment.id,
      makeUser(deliveryPerson.id, UserRole.DELIVERY),
      { status: DeliveryStatus.PICKED_UP },
    );

    expect(ordersService.updateStatusInTransaction).toHaveBeenCalledWith(
      manager,
      order.id,
      expect.objectContaining({ id: deliveryPerson.id }),
      { status: OrderStatus.OUT_FOR_DELIVERY, note: undefined },
    );
    expect(result.status).toBe(DeliveryStatus.PICKED_UP);
    expect(result.pickedUpAt).toBeInstanceOf(Date);
  });

  it('synchronizes delivery completion and records its timestamp', async () => {
    order.status = OrderStatus.OUT_FOR_DELIVERY;
    assignment.status = DeliveryStatus.PICKED_UP;

    const result = await deliveryService.updateAssignmentStatus(
      assignment.id,
      makeUser(deliveryPerson.id, UserRole.DELIVERY),
      { status: DeliveryStatus.DELIVERED },
    );

    expect(ordersService.updateStatusInTransaction).toHaveBeenCalledWith(
      manager,
      order.id,
      expect.objectContaining({ id: deliveryPerson.id }),
      { status: OrderStatus.DELIVERED, note: undefined },
    );
    expect(result.status).toBe(DeliveryStatus.DELIVERED);
    expect(result.deliveredAt).toBeInstanceOf(Date);
  });

  it('rejects status changes from an unassigned delivery person', async () => {
    await expect(
      deliveryService.updateAssignmentStatus(
        assignment.id,
        makeUser('another-courier', UserRole.DELIVERY),
        { status: DeliveryStatus.PICKED_UP },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(ordersService.updateStatusInTransaction).not.toHaveBeenCalled();
  });
});

function queryBuilder(
  overrides: Record<string, jest.Mock>,
): Record<string, jest.Mock> {
  const builder: Record<string, jest.Mock> = {};
  for (const method of [
    'addSelect',
    'innerJoin',
    'innerJoinAndSelect',
    'leftJoin',
    'leftJoinAndSelect',
    'orderBy',
    'select',
    'where',
    'addOrderBy',
  ]) {
    builder[method] = jest.fn().mockReturnValue(builder);
  }
  Object.assign(builder, overrides);
  return builder;
}

function makeUser(id: string, role: UserRole): AuthenticatedUser {
  return {
    id,
    fullName: 'Test User',
    email: `${id}@example.com`,
    phone: null,
    role,
    isActive: true,
  };
}
