import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import {
  Order,
  OrderPaymentMethod,
} from '../orders/entities/order.entity';
import { OrderStatus } from '../orders/order-status.enum';
import { isAllowedOrderStatusTransition } from '../orders/order-status-transitions';
import { OrdersService } from '../orders/orders.service';
import { Payment } from '../payments/entities/payment.entity';
import { PaymentStatus } from '../payments/enums/payment-status.enum';
import { Restaurant } from '../restaurants/entities/restaurant.entity';
import { User, UserRole } from '../users/entities/user.entity';
import { CreateDeliveryAssignmentDto } from './dto/create-delivery-assignment.dto';
import { UpdateDeliveryAssignmentStatusDto } from './dto/update-delivery-assignment-status.dto';
import {
  DeliveryAssignment,
  DeliveryStatus,
} from './entities/delivery-assignment.entity';
import { DeliveryRating } from './entities/delivery-rating.entity';

const ASSIGNMENT_TRANSITIONS: Record<
  DeliveryStatus,
  readonly DeliveryStatus[]
> = {
  [DeliveryStatus.ASSIGNED]: [
    DeliveryStatus.PICKED_UP,
    DeliveryStatus.CANCELLED,
  ],
  [DeliveryStatus.PICKED_UP]: [DeliveryStatus.DELIVERED],
  [DeliveryStatus.DELIVERED]: [],
  [DeliveryStatus.CANCELLED]: [],
};

export interface PublicDeliveryAssignment {
  id: string;
  status: DeliveryStatus;
  assignedAt: Date;
  pickedUpAt: Date | null;
  deliveredAt: Date | null;
  order: {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    createdAt: Date;
    paymentMethod: string | null;
    paymentStatus: PaymentStatus | null;
    amountPaid: string | null;
    contactPhone: string | null;
    customerName: string | null;
    deliveryAddress: string;
    specialInstructions: string | null;
    total: string;
    restaurant: {
      id: string;
      name: string;
      cuisine: string;
      city: string;
      address: string;
      phone: string | null;
    };
    items: Array<{
      id: string;
      name: string;
      imageUrl: string | null;
      quantity: number;
      unitPrice: string;
      subtotal: string;
      selectedCustomizations: Record<string, unknown>;
    }>;
  };
}

export interface AvailableDeliveryOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  createdAt: Date;
  total: string;
  paymentMethod: string | null;
  paymentStatus: PaymentStatus | null;
  restaurant: {
    id: string;
    name: string;
    city: string;
    address: string;
  };
  items: Array<{ id: string; name: string; quantity: number }>;
}

@Injectable()
export class DeliveryService {
  constructor(
    @InjectRepository(DeliveryAssignment)
    private readonly assignmentsRepository: Repository<DeliveryAssignment>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly ordersService: OrdersService,
  ) {}

  async findAvailableOrders(): Promise<AvailableDeliveryOrder[]> {
    const orders = await this.ordersRepository
      .createQueryBuilder('order')
      .innerJoinAndSelect('order.restaurant', 'restaurant')
      .leftJoinAndSelect('order.items', 'orderItem')
      .leftJoinAndSelect('orderItem.menuItem', 'menuItem')
      .leftJoinAndSelect('order.payments', 'payment')
      .leftJoin('order.table', 'table')
      .leftJoin('order.deliveryAssignment', 'assignment')
      .where('order.status = :status', { status: OrderStatus.READY })
      .andWhere('table.id IS NULL')
      .andWhere('assignment.id IS NULL')
      .andWhere(
        `(order.paymentMethod IS DISTINCT FROM :onlineCard OR EXISTS (
          SELECT 1 FROM payments paid_payment
          WHERE paid_payment.order_id = order.id
          AND paid_payment.payment_status = :paidStatus
        ))`,
        {
          onlineCard: OrderPaymentMethod.ONLINE_CARD,
          paidStatus: PaymentStatus.PAID,
        },
      )
      .orderBy('order.createdAt', 'ASC')
      .getMany();

    return orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      createdAt: order.createdAt,
      total: order.total,
      paymentMethod: order.paymentMethod,
      paymentStatus:
        order.payments?.find((payment) => payment.paymentStatus === PaymentStatus.PAID)
          ?.paymentStatus ?? null,
      restaurant: {
        id: order.restaurant.id,
        name: order.restaurant.name,
        city: order.restaurant.city,
        address: order.restaurant.address,
      },
      items: (order.items ?? []).map((item) => ({
        id: item.id,
        name: item.menuItem.name,
        quantity: item.quantity,
      })),
    }));
  }

  async acceptAvailableOrder(
    orderId: string,
    user: AuthenticatedUser,
  ): Promise<PublicDeliveryAssignment> {
    if (user.role !== UserRole.DELIVERY) {
      throw new ForbiddenException('Only delivery riders can accept orders');
    }

    try {
      return await this.dataSource.transaction(async (manager) => {
        const lockedOrder = await manager.findOne(Order, {
          where: { id: orderId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!lockedOrder) {
          throw new NotFoundException('Order not found');
        }
        await this.assertOrderPaymentReceived(manager, lockedOrder);
        if (lockedOrder.status !== OrderStatus.READY) {
          throw new BadRequestException(
            'Only ready delivery orders can be accepted',
          );
        }
        const order = await manager.findOne(Order, {
          where: { id: orderId },
          relations: {
            restaurant: true,
            table: true,
            customer: true,
            items: { menuItem: true },
          },
        });
        if (!order) {
          throw new NotFoundException('Order not found');
        }
        if (order.table) {
          throw new BadRequestException(
            'Dine-in orders cannot be accepted for delivery',
          );
        }

        const rider = await manager.findOne(User, {
          where: { id: user.id, role: UserRole.DELIVERY, isActive: true },
        });
        if (!rider) {
          throw new ForbiddenException('This rider account is not active');
        }

        const existingAssignment = await manager
          .createQueryBuilder(DeliveryAssignment, 'assignment')
          .innerJoin('assignment.order', 'assignmentOrder')
          .where('assignmentOrder.id = :orderId', { orderId })
          .getOne();
        if (existingAssignment) {
          throw new ConflictException(
            'This delivery has already been accepted',
          );
        }

        const assignment = manager.create(DeliveryAssignment, {
          order,
          deliveryPerson: rider,
          status: DeliveryStatus.ASSIGNED,
        });
        return toPublicAssignment(
          await manager.save(DeliveryAssignment, assignment),
        );
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('This delivery has already been accepted');
      }
      throw error;
    }
  }

  async listActiveDeliveryPeople(): Promise<
    Array<{
      id: string;
      fullName: string;
      averageRating: number | null;
      ratingCount: number;
    }>
  > {
    const people = await this.usersRepository
      .createQueryBuilder('user')
      .leftJoin(
        DeliveryRating,
        'rating',
        'rating.deliveryPerson = user.id',
      )
      .select('user.id', 'id')
      .addSelect('user.fullName', 'fullName')
      .addSelect('COUNT(rating.id)', 'ratingCount')
      .addSelect('ROUND(AVG(rating.rating)::numeric, 1)', 'averageRating')
      .where('user.role = :role', { role: UserRole.DELIVERY })
      .andWhere('user.isActive = true')
      .groupBy('user.id')
      .addGroupBy('user.fullName')
      .orderBy('user.fullName', 'ASC')
      .addOrderBy('user.id', 'ASC')
      .getRawMany<{
        id: string;
        fullName: string;
        ratingCount: string;
        averageRating: string | null;
      }>();

    return people.map((person) => {
      const ratingCount = Number(person.ratingCount);
      const average =
        person.averageRating == null ? null : Number(person.averageRating);
      return {
        id: person.id,
        fullName: person.fullName,
        ratingCount: Number.isFinite(ratingCount) ? ratingCount : 0,
        averageRating:
          ratingCount > 0 && average !== null && Number.isFinite(average)
            ? average
            : null,
      };
    });
  }

  async createAssignment(
    user: AuthenticatedUser,
    input: CreateDeliveryAssignmentDto,
  ): Promise<PublicDeliveryAssignment> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const order = await manager.findOne(Order, {
          where: { id: input.orderId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!order) {
          throw new NotFoundException('Order not found');
        }

        const restaurantId = await this.findRestaurantId(
          manager,
          order.id,
        );
        const restaurant = await manager
          .createQueryBuilder(Restaurant, 'restaurant')
          .leftJoin('restaurant.owner', 'owner')
          .addSelect('owner.id')
          .where('restaurant.id = :restaurantId', { restaurantId })
          .getOne();
        if (!restaurant) {
          throw new NotFoundException('Restaurant not found');
        }
        if (
          user.role === UserRole.RESTAURANT &&
          restaurant.owner.id !== user.id
        ) {
          throw new ForbiddenException(
            'You cannot assign delivery for this restaurant',
          );
        }
        if (order.status !== OrderStatus.READY) {
          throw new BadRequestException(
            'Only ready orders can be assigned for delivery',
          );
        }
        await this.assertOrderPaymentReceived(manager, order);

        const deliveryPerson = await manager
          .createQueryBuilder(User, 'deliveryPerson')
          .select([
            'deliveryPerson.id',
            'deliveryPerson.role',
            'deliveryPerson.isActive',
          ])
          .where('deliveryPerson.id = :id', {
            id: input.deliveryPersonId,
          })
          .getOne();
        if (
          !deliveryPerson ||
          deliveryPerson.role !== UserRole.DELIVERY ||
          !deliveryPerson.isActive
        ) {
          throw new BadRequestException(
            'The selected delivery person is not eligible',
          );
        }

        const existingAssignment = await manager
          .createQueryBuilder(DeliveryAssignment, 'assignment')
          .innerJoin('assignment.order', 'assignmentOrder')
          .where('assignmentOrder.id = :orderId', { orderId: order.id })
          .getOne();
        if (existingAssignment) {
          throw new ConflictException(
            'This order already has a delivery assignment',
          );
        }

        order.restaurant = restaurant;
        order.items = [];
        const assignment = manager.create(DeliveryAssignment, {
          order,
          deliveryPerson: { id: deliveryPerson.id },
          status: DeliveryStatus.ASSIGNED,
        });
        const savedAssignment = await manager.save(
          DeliveryAssignment,
          assignment,
        );
        return toPublicAssignment(savedAssignment);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'This order already has a delivery assignment',
        );
      }
      throw error;
    }
  }

  async findMyAssignments(
    deliveryPersonId: string,
  ): Promise<PublicDeliveryAssignment[]> {
    const assignments = await this.createReadQuery()
      .where('deliveryPerson.id = :deliveryPersonId', {
        deliveryPersonId,
      })
      .orderBy('assignment.assignedAt', 'DESC')
      .addOrderBy('assignment.id', 'ASC')
      .getMany();

    return assignments.map(toPublicAssignment);
  }

  async findAssignment(
    id: string,
    user: AuthenticatedUser,
  ): Promise<PublicDeliveryAssignment> {
    const assignment = await this.createReadQuery()
      .where('assignment.id = :id', { id })
      .getOne();

    if (!assignment) {
      throw new NotFoundException('Delivery assignment not found');
    }
    if (
      user.role === UserRole.DELIVERY &&
      assignment.deliveryPerson.id !== user.id
    ) {
      throw new ForbiddenException(
        'You cannot access this delivery assignment',
      );
    }
    if (
      user.role === UserRole.RESTAURANT &&
      assignment.order.restaurant.owner.id !== user.id
    ) {
      throw new ForbiddenException(
        'You cannot access this delivery assignment',
      );
    }

    return toPublicAssignment(assignment);
  }

  async updateAssignmentStatus(
    id: string,
    user: AuthenticatedUser,
    input: UpdateDeliveryAssignmentStatusDto,
  ): Promise<{
    id: string;
    status: DeliveryStatus;
    assignedAt: Date;
    pickedUpAt: Date | null;
    deliveredAt: Date | null;
    order: {
      id: string;
      orderNumber: string;
      status: OrderStatus;
    };
  }> {
    return this.dataSource.transaction(async (manager) => {
      const context = await manager
        .createQueryBuilder(DeliveryAssignment, 'assignment')
        .innerJoin('assignment.order', 'order')
        .innerJoin('assignment.deliveryPerson', 'deliveryPerson')
        .select('order.id', 'orderId')
        .addSelect('deliveryPerson.id', 'deliveryPersonId')
        .where('assignment.id = :id', { id })
        .getRawOne<{
          orderId: string;
          deliveryPersonId: string;
        }>();
      if (!context) {
        throw new NotFoundException('Delivery assignment not found');
      }

      const order = await manager.findOne(Order, {
        where: { id: context.orderId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) {
        throw new NotFoundException('Order not found');
      }
      const assignment = await manager.findOne(DeliveryAssignment, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!assignment) {
        throw new NotFoundException('Delivery assignment not found');
      }

      if (
        user.role === UserRole.DELIVERY &&
        context.deliveryPersonId !== user.id
      ) {
        throw new ForbiddenException(
          'You cannot update this delivery assignment',
        );
      }
      if (
        input.status === DeliveryStatus.CANCELLED &&
        user.role !== UserRole.ADMIN
      ) {
        throw new ForbiddenException(
          'Only an administrator can cancel a delivery assignment',
        );
      }
      if (!ASSIGNMENT_TRANSITIONS[assignment.status].includes(input.status)) {
        throw new BadRequestException(
          'Invalid delivery assignment status transition',
        );
      }

      const orderStatus = toOrderStatus(input.status);
      if (
        !isAllowedOrderStatusTransition(
          user.role,
          order.status,
          orderStatus,
        )
      ) {
        throw new BadRequestException('Invalid order status transition');
      }

      const updatedOrder =
        await this.ordersService.updateStatusInTransaction(
          manager,
          context.orderId,
          user,
          { status: orderStatus, note: input.note },
        );
      const updatedAssignment = await manager.findOne(DeliveryAssignment, {
        where: { id },
      });
      if (!updatedAssignment) {
        throw new NotFoundException('Delivery assignment not found');
      }

      return {
        id: updatedAssignment.id,
        status: updatedAssignment.status,
        assignedAt: updatedAssignment.assignedAt,
        pickedUpAt: updatedAssignment.pickedUpAt,
        deliveredAt: updatedAssignment.deliveredAt,
        order: {
          id: updatedOrder.id,
          orderNumber: updatedOrder.orderNumber,
          status: updatedOrder.status,
        },
      };
    });
  }

  private createReadQuery() {
    return this.assignmentsRepository
      .createQueryBuilder('assignment')
      .innerJoinAndSelect('assignment.order', 'order')
      .innerJoinAndSelect('order.restaurant', 'restaurant')
      .leftJoinAndSelect('order.items', 'orderItem')
      .leftJoinAndSelect('orderItem.menuItem', 'menuItem')
      .leftJoinAndSelect('order.payments', 'payment')
      .leftJoin('assignment.deliveryPerson', 'deliveryPerson')
      .addSelect('deliveryPerson.id')
      .leftJoin('order.customer', 'customer')
      .addSelect(['customer.id', 'customer.fullName'])
      .leftJoin('restaurant.owner', 'restaurantOwner')
      .addSelect('restaurantOwner.id');
  }

  private async findRestaurantId(
    manager: EntityManager,
    orderId: string,
  ): Promise<string> {
    const result = await manager
      .createQueryBuilder(Order, 'order')
      .innerJoin('order.restaurant', 'restaurant')
      .select('restaurant.id', 'restaurantId')
      .where('order.id = :orderId', { orderId })
      .getRawOne<{ restaurantId: string }>();

    if (!result) {
      throw new NotFoundException('Restaurant not found');
    }

    return result.restaurantId;
  }

  private async assertOrderPaymentReceived(
    manager: EntityManager,
    order: Order,
  ): Promise<void> {
    if (order.paymentMethod !== OrderPaymentMethod.ONLINE_CARD) return;
    const payment = await manager.findOne(Payment, {
      where: {
        order: { id: order.id },
        paymentStatus: PaymentStatus.PAID,
      },
    });
    if (!payment) {
      throw new BadRequestException(
        'An online payment must be verified before delivery can be assigned.',
      );
    }
  }

}

function toOrderStatus(status: DeliveryStatus): OrderStatus {
  switch (status) {
    case DeliveryStatus.PICKED_UP:
      return OrderStatus.OUT_FOR_DELIVERY;
    case DeliveryStatus.DELIVERED:
      return OrderStatus.DELIVERED;
    case DeliveryStatus.CANCELLED:
      return OrderStatus.CANCELLED;
    case DeliveryStatus.ASSIGNED:
      throw new BadRequestException(
        'An assignment cannot transition back to assigned',
      );
  }
}

function toPublicAssignment(
  assignment: DeliveryAssignment,
): PublicDeliveryAssignment {
  const order = assignment.order as Order;
  const restaurant = order.restaurant;
  return {
    id: assignment.id,
    status: assignment.status,
    assignedAt: assignment.assignedAt,
    pickedUpAt: assignment.pickedUpAt,
    deliveredAt: assignment.deliveredAt,
    order: {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      createdAt: order.createdAt,
      paymentMethod: order.paymentMethod,
      paymentStatus:
        order.payments?.find((payment) => payment.paymentStatus === PaymentStatus.PAID)
          ?.paymentStatus ?? null,
      amountPaid:
        order.payments?.find((payment) => payment.paymentStatus === PaymentStatus.PAID)
          ?.amount ?? null,
      contactPhone: order.contactPhone,
      customerName: order.customer?.fullName ?? null,
      deliveryAddress: order.deliveryAddress,
      specialInstructions: order.specialInstructions,
      total: order.total,
      restaurant: {
        id: restaurant.id,
        name: restaurant.name,
        cuisine: restaurant.cuisine,
        city: restaurant.city,
        address: restaurant.address,
        phone: restaurant.phone,
      },
      items: (order.items ?? []).map((item) => ({
        id: item.id,
        name: item.menuItem.name,
        imageUrl: item.menuItem.imageUrl,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.subtotal,
        selectedCustomizations: item.selectedCustomizations,
      })),
    },
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'driverError' in error &&
    typeof error.driverError === 'object' &&
    error.driverError !== null &&
    'code' in error.driverError &&
    error.driverError.code === '23505'
  );
}
