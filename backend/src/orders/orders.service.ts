import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import {
  DeliveryAssignment,
  DeliveryStatus,
} from '../delivery/entities/delivery-assignment.entity';
import { MenuItem } from '../menu/entities/menu-item.entity';
import { discountFor } from '../offers/offers.service';
import { Offer } from '../offers/entities/offer.entity';
import { RestaurantTable } from '../restaurants/entities/restaurant-table.entity';
import { User } from '../users/entities/user.entity';
import { RecommendationsService } from '../recommendations/recommendations.service';
import { OrderEvents } from './order-events';
import type { MenuCustomizationGroup } from '../menu/entities/menu-item.entity';
import { Restaurant } from '../restaurants/entities/restaurant.entity';
import { UserRole } from '../users/entities/user.entity';
import {
  CreateOrderCustomizationSelectionDto,
  CreateOrderDto,
} from './dto/create-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { OrderItem } from './entities/order-item.entity';
import { OrderStatusLog } from './entities/order-status-log.entity';
import { Order, OrderPaymentMethod } from './entities/order.entity';
import { OrderStatus } from './order-status.enum';
import { isAllowedOrderStatusTransition } from './order-status-transitions';
import { randomUUID } from 'node:crypto';
import { Payment } from '../payments/entities/payment.entity';
import { PaymentStatus } from '../payments/enums/payment-status.enum';

export interface PublicOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  subtotal: string;
  deliveryFee: string;
  discount: string;
  total: string;
  paymentMethod: OrderPaymentMethod | null;
  paymentId: string | null;
  paymentStatus: PaymentStatus | null;
  amountPaid: string | null;
  transactionReference: string | null;
  deliveryAddress: string;
  specialInstructions: string | null;
  restaurant: {
    id: string;
    name: string;
    cuisine: string;
    city: string;
  };
  items: Array<{
    id: string;
    menuItem: {
      id: string;
      name: string;
      imageUrl: string | null;
    };
    quantity: number;
    unitPrice: string;
    subtotal: string;
    selectedCustomizations: Record<string, unknown>;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicOrderStatusHistoryEntry {
  status: OrderStatus;
  changedAt: Date;
}

export interface PublicOrderDetail extends PublicOrder {
  statusHistory: PublicOrderStatusHistoryEntry[];
}

export interface RestaurantOrder extends PublicOrder {
  contactPhone: string | null;
  customerName: string;
  table: { id: string; label: string } | null;
  deliveryAssignment: {
    id: string;
    status: DeliveryStatus;
    deliveryPersonName: string;
  } | null;
}

const MAX_ORDER_TOTAL_CENTS = 999_999_999_999n;
const MAX_UNIT_PRICE_CENTS = 9_999_999_999n;

export interface CreateOrderOptions {
  paymentMethod?: OrderPaymentMethod;
  publishCreated?: boolean;
  afterCreate?: (manager: EntityManager, order: Order) => Promise<void>;
}

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @Optional()
    private readonly orderEvents?: OrderEvents,
    @Optional()
    @Inject(RecommendationsService)
    private readonly recommendations?: RecommendationsService,
  ) {}

  async create(
    customerId: string,
    input: CreateOrderDto,
    options: CreateOrderOptions = {},
  ): Promise<PublicOrder> {
    if (
      !Array.isArray(input.items) ||
      input.items.length === 0 ||
      input.items.length > 50
    ) {
      throw new BadRequestException('An order must contain between 1 and 50 items');
    }

    const seenMenuItems = new Set<string>();
    for (const item of input.items) {
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
        throw new BadRequestException('Item quantities must be between 1 and 99');
      }
      if (seenMenuItems.has(item.menuItemId)) {
        throw new BadRequestException('Duplicate menu items are not allowed');
      }
      seenMenuItems.add(item.menuItemId);
    }
    if (typeof input.contactPhone !== 'string') {
      throw new BadRequestException('Contact phone is required');
    }
    const contactPhone = input.contactPhone.trim();
    const phoneDigits = contactPhone.replace(/\D/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      throw new BadRequestException('Contact phone must contain 7 to 15 digits');
    }

    const created = await this.dataSource.transaction(async (manager) => {
      const restaurant = await manager.findOne(Restaurant, {
        where: { id: input.restaurantId, isActive: true },
      });
      if (!restaurant) {
        throw new NotFoundException('Restaurant not found');
      }

      const menuItems = await manager
        .createQueryBuilder(MenuItem, 'menuItem')
        .innerJoinAndSelect('menuItem.restaurant', 'restaurant')
        .innerJoinAndSelect('menuItem.category', 'category')
        .where('menuItem.id IN (:...menuItemIds)', {
          menuItemIds: input.items.map((item) => item.menuItemId),
        })
        .andWhere('restaurant.id = :restaurantId', {
          restaurantId: restaurant.id,
        })
        .andWhere('restaurant.isActive = :restaurantActive', {
          restaurantActive: true,
        })
        .andWhere('menuItem.isAvailable = :isAvailable', {
          isAvailable: true,
        })
        .andWhere('category.isActive = :categoryActive', {
          categoryActive: true,
        })
        .getMany();

      if (menuItems.length !== input.items.length) {
        throw new BadRequestException(
          'One or more menu items are unavailable or do not belong to this restaurant',
        );
      }

      const menuItemsById = new Map(
        menuItems.map((menuItem) => [menuItem.id, menuItem]),
      );
      const orderItemData = input.items.map((requestedItem) => {
        const menuItem = menuItemsById.get(requestedItem.menuItemId);
        if (!menuItem) {
          throw new BadRequestException('Invalid menu item');
        }

        const customization = resolveCustomizations(
          menuItem.customizationGroups,
          requestedItem.customizations ?? [],
        );
        const unitPriceCents =
          amountToCents(menuItem.price) + customization.totalCents;
        if (unitPriceCents > MAX_UNIT_PRICE_CENTS) {
          throw new BadRequestException('Item price exceeds the supported limit');
        }
        const lineTotalCents =
          unitPriceCents * BigInt(requestedItem.quantity);
        return {
          menuItem,
          quantity: requestedItem.quantity,
          unitPrice: centsToAmount(unitPriceCents),
          subtotal: centsToAmount(lineTotalCents),
          lineTotalCents,
          selectedCustomizations: customization.snapshot,
        };
      });
      const subtotalCents = orderItemData.reduce(
        (total, item) => total + item.lineTotalCents,
        0n,
      );
      if (subtotalCents > MAX_ORDER_TOTAL_CENTS) {
        throw new BadRequestException('Order total exceeds the supported limit');
      }

      let discountCents = 0n;
      let offer: Offer | null = null;
      if (input.offerCode) {
        const now = new Date();
        offer = await manager
          .createQueryBuilder(Offer, 'offer')
          .innerJoin('offer.restaurant', 'offerRestaurant')
          .where('UPPER(offer.code) = :code', { code: input.offerCode })
          .andWhere('offerRestaurant.id = :restaurantId', {
            restaurantId: restaurant.id,
          })
          .andWhere('offer.isActive = true')
          .andWhere('offer.startDate <= :now', { now })
          .andWhere('offer.endDate > :now', { now })
          .getOne();
        if (!offer) {
          throw new BadRequestException(
            'That offer code is not valid for this restaurant.',
          );
        }
        discountCents = discountFor(offer, subtotalCents);
      }

      let table: RestaurantTable | null = null;
      if (input.tableToken) {
        table = await manager
          .createQueryBuilder(RestaurantTable, 'table')
          .innerJoin('table.restaurant', 'tableRestaurant')
          .where('table.qrToken = :token', { token: input.tableToken })
          .andWhere('table.isActive = true')
          .andWhere('tableRestaurant.id = :restaurantId', {
            restaurantId: restaurant.id,
          })
          .getOne();
        if (!table) {
          throw new BadRequestException(
            'That table code does not belong to this restaurant.',
          );
        }
      }

      const order = manager.create(Order, {
        customer: { id: customerId },
        restaurant,
        orderNumber: `ORD-${randomUUID()}`,
        status: OrderStatus.PENDING,
        subtotal: centsToAmount(subtotalCents),
        deliveryFee: '0.00',
        discount: centsToAmount(discountCents),
        total: centsToAmount(subtotalCents - discountCents),
        offer,
        promoCode: offer?.code ?? null,
        table,
        deliveryAddress: input.deliveryAddress.trim(),
        contactPhone,
        paymentMethod:
          options.paymentMethod ?? OrderPaymentMethod.CASH_ON_DELIVERY,
        specialInstructions: input.specialInstructions?.trim() || null,
      });
      const savedOrder = await manager.save(Order, order);
      const orderItems = orderItemData.map((item) =>
        manager.create(OrderItem, {
          order: savedOrder,
          menuItem: item.menuItem,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          subtotal: item.subtotal,
          selectedCustomizations: item.selectedCustomizations,
        }),
      );
      const savedItems = await manager.save(OrderItem, orderItems);

      const statusLog = manager.create(OrderStatusLog, {
        order: savedOrder,
        status: OrderStatus.PENDING,
        note: 'Order placed',
      });
      await manager.save(OrderStatusLog, statusLog);

      savedOrder.items = savedItems;
      await options.afterCreate?.(manager, savedOrder);
      if (this.orderEvents && options.publishCreated !== false) {
        const owner = await manager
          .createQueryBuilder(User, 'owner')
          .innerJoin('owner.restaurants', 'ownedRestaurant')
          .where('ownedRestaurant.id = :id', { id: restaurant.id })
          .getOne();
        this.orderEvents.publish({
          orderId: savedOrder.id,
          orderNumber: savedOrder.orderNumber,
          status: savedOrder.status,
          customerId,
          ownerId: owner?.id ?? null,
          riderId: null,
        });
      }
      return toPublicOrder(savedOrder);
    });
    if (options.publishCreated !== false) {
      this.recommendations?.invalidate(customerId);
    }
    return created;
  }

  async findMyOrders(customerId: string): Promise<PublicOrder[]> {
    const orders = await this.createOrderReadQuery()
      .where('customer.id = :customerId', { customerId })
      .getMany();

    return orders.map(toPublicOrder);
  }

  async findRestaurantOrders(ownerId: string): Promise<RestaurantOrder[]> {
    const orders = await this.createOrderReadQuery()
      .addSelect(['customer.fullName'])
      .leftJoinAndSelect('order.table', 'restaurantTable')
      .leftJoinAndSelect('order.deliveryAssignment', 'deliveryAssignment')
      .leftJoin('deliveryAssignment.deliveryPerson', 'assignedRider')
      .addSelect(['assignedRider.id', 'assignedRider.fullName'])
      .where('restaurantOwner.id = :ownerId', { ownerId })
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
      .getMany();

    return orders.map(toRestaurantOrder);
  }

  async findByOrderNumber(
    orderNumber: string,
    user: AuthenticatedUser,
  ): Promise<PublicOrderDetail> {
    const match = await this.ordersRepository
      .createQueryBuilder('order')
      .innerJoin('order.customer', 'customer')
      .where('order.orderNumber = :orderNumber', { orderNumber })
      .andWhere('customer.id = :customerId', { customerId: user.id })
      .getOne();

    if (!match) {
      throw new NotFoundException('Order not found');
    }

    return this.findOne(match.id, user);
  }

  async findOne(
    id: string,
    user: AuthenticatedUser,
  ): Promise<PublicOrderDetail> {
    const order = await this.createOrderReadQuery()
      .leftJoinAndMapMany('order.statusLogs', 'order.statusLogs', 'statusLog')
      .addSelect(['statusLog.id', 'statusLog.status', 'statusLog.changedAt'])
      .where('order.id = :orderId', { orderId: id })
      .orderBy('statusLog.changedAt', 'ASC')
      .addOrderBy('statusLog.id', 'ASC')
      .getOne();

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (
      user.role === UserRole.CUSTOMER &&
      order.customer.id !== user.id
    ) {
      throw new ForbiddenException('You cannot access this order');
    }
    if (
      user.role === UserRole.RESTAURANT &&
      order.restaurant.owner.id !== user.id
    ) {
      throw new ForbiddenException('You cannot access this order');
    }

    return {
      ...toPublicOrder(order),
      statusHistory: (order.statusLogs ?? [])
        .slice()
        .sort(
          (left, right) =>
            left.changedAt.getTime() - right.changedAt.getTime() ||
            left.id.localeCompare(right.id),
        )
        .map(({ status, changedAt }) => ({ status, changedAt })),
    };
  }

  async publishOnlineOrderReleased(orderId: string): Promise<void> {
    if (!this.orderEvents) return;
    const ids = await this.ordersRepository
      .createQueryBuilder('order')
      .innerJoin('order.customer', 'customer')
      .innerJoin('order.restaurant', 'restaurant')
      .innerJoin('restaurant.owner', 'owner')
      .leftJoin('order.deliveryAssignment', 'assignment')
      .leftJoin('assignment.deliveryPerson', 'rider')
      .select('order.id', 'orderId')
      .addSelect('order.orderNumber', 'orderNumber')
      .addSelect('order.status', 'status')
      .addSelect('customer.id', 'customerId')
      .addSelect('owner.id', 'ownerId')
      .addSelect('rider.id', 'riderId')
      .where('order.id = :orderId', { orderId })
      .getRawOne<{
        orderId: string;
        orderNumber: string;
        status: OrderStatus;
        customerId: string;
        ownerId: string | null;
        riderId: string | null;
      }>();
    if (!ids) return;
    this.recommendations?.invalidate(ids.customerId);
    this.orderEvents.publish({
      orderId: ids.orderId,
      orderNumber: ids.orderNumber,
      status: ids.status,
      customerId: ids.customerId,
      ownerId: ids.ownerId,
      riderId: ids.riderId,
    });
  }

  async updateStatus(
    id: string,
    user: AuthenticatedUser,
    input: UpdateOrderStatusDto,
  ): Promise<{
    id: string;
    orderNumber: string;
    status: OrderStatus;
    updatedAt: Date;
  }> {
    return this.dataSource.transaction((manager) =>
      this.updateStatusInTransaction(manager, id, user, input),
    );
  }

  async updateStatusInTransaction(
    manager: EntityManager,
    id: string,
    user: AuthenticatedUser,
    input: UpdateOrderStatusDto,
  ): Promise<{
    id: string;
    orderNumber: string;
    status: OrderStatus;
    updatedAt: Date;
  }> {
    const order = await manager.findOne(Order, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (order.paymentMethod === OrderPaymentMethod.ONLINE_CARD) {
      const verifiedPaymentCount = await manager
        .createQueryBuilder(Payment, 'payment')
        .innerJoin('payment.order', 'paymentOrder')
        .where('paymentOrder.id = :orderId', { orderId: order.id })
        .andWhere('payment.paymentStatus = :paidStatus', {
          paidStatus: PaymentStatus.PAID,
        })
        .getCount();
      if (verifiedPaymentCount === 0) {
        throw new BadRequestException(
          'Online payment must be verified before this order can be processed.',
        );
      }
    }

    const restaurant = await manager
      .createQueryBuilder(Restaurant, 'restaurant')
      .leftJoin('restaurant.owner', 'owner')
      .addSelect('owner.id')
      .where('restaurant.id = :restaurantId', {
        restaurantId: await this.findRestaurantId(manager, order.id),
      })
      .getOne();
    if (!restaurant) {
      throw new NotFoundException('Restaurant not found');
    }

    const assignment = await this.findDeliveryAssignment(manager, order.id);

    this.authorizeStatusChange(user, order, restaurant, assignment, input.status);
    if (
      !isAllowedOrderStatusTransition(
        user.role,
        order.status,
        input.status,
      )
    ) {
      throw new BadRequestException('Invalid order status transition');
    }

    const now = new Date();
    if (input.status === OrderStatus.OUT_FOR_DELIVERY && assignment) {
      assignment.status = DeliveryStatus.PICKED_UP;
      assignment.pickedUpAt = now;
      await manager.save(DeliveryAssignment, assignment);
    }
    if (input.status === OrderStatus.DELIVERED && assignment) {
      assignment.status = DeliveryStatus.DELIVERED;
      assignment.deliveredAt = now;
      await manager.save(DeliveryAssignment, assignment);
    }
    if (
      input.status === OrderStatus.CANCELLED &&
      assignment &&
      assignment.status !== DeliveryStatus.CANCELLED
    ) {
      assignment.status = DeliveryStatus.CANCELLED;
      await manager.save(DeliveryAssignment, assignment);
    }

    order.status = input.status;
    const updatedOrder = await manager.save(Order, order);
    await manager.save(
      OrderStatusLog,
      manager.create(OrderStatusLog, {
        order: updatedOrder,
        status: input.status,
        note: input.note?.trim() || null,
      }),
    );

    if (this.orderEvents) {
      const ids = await manager
        .createQueryBuilder(Order, 'statusOrder')
        .innerJoin('statusOrder.customer', 'customer')
        .innerJoin('statusOrder.restaurant', 'statusRestaurant')
        .innerJoin('statusRestaurant.owner', 'owner')
        .leftJoin('statusOrder.deliveryAssignment', 'assignment')
        .leftJoin('assignment.deliveryPerson', 'rider')
        .select('customer.id', 'customerId')
        .addSelect('owner.id', 'ownerId')
        .addSelect('rider.id', 'riderId')
        .where('statusOrder.id = :id', { id: updatedOrder.id })
        .getRawOne<{
          customerId: string;
          ownerId: string;
          riderId: string | null;
        }>();
      this.orderEvents.publish({
        orderId: updatedOrder.id,
        orderNumber: updatedOrder.orderNumber,
        status: updatedOrder.status,
        customerId: ids?.customerId ?? null,
        ownerId: ids?.ownerId ?? null,
        riderId: ids?.riderId ?? null,
      });
    }

    return {
      id: updatedOrder.id,
      orderNumber: updatedOrder.orderNumber,
      status: updatedOrder.status,
      updatedAt: updatedOrder.updatedAt,
    };
  }

  private createOrderReadQuery() {
    return this.ordersRepository
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.restaurant', 'restaurant')
      .leftJoinAndSelect('order.items', 'orderItem')
      .leftJoinAndSelect('orderItem.menuItem', 'menuItem')
      .leftJoinAndSelect('order.payments', 'payment')
      .leftJoin('order.customer', 'customer')
      .addSelect('customer.id')
      .leftJoin('restaurant.owner', 'restaurantOwner')
      .addSelect('restaurantOwner.id')
      .orderBy('order.createdAt', 'DESC')
      .addOrderBy('order.id', 'ASC');
  }

  private async findDeliveryAssignment(
    manager: EntityManager,
    orderId: string,
  ): Promise<DeliveryAssignment | null> {
    return manager
      .createQueryBuilder(DeliveryAssignment, 'assignment')
      .innerJoin('assignment.order', 'assignmentOrder')
      .leftJoin('assignment.deliveryPerson', 'deliveryPerson')
      .addSelect('deliveryPerson.id')
      .where('assignmentOrder.id = :orderId', { orderId })
      .getOne();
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

  private authorizeStatusChange(
    user: AuthenticatedUser,
    order: Order,
    restaurant: Restaurant,
    assignment: DeliveryAssignment | null,
    newStatus: OrderStatus,
  ): void {
    if (
      user.role === UserRole.RESTAURANT &&
      restaurant.owner.id !== user.id
    ) {
      throw new ForbiddenException('You cannot update this order');
    }

    if (user.role === UserRole.DELIVERY) {
      if (
        !assignment ||
        assignment.deliveryPerson.id !== user.id ||
        !(
          (order.status === OrderStatus.READY &&
            newStatus === OrderStatus.OUT_FOR_DELIVERY &&
            assignment.status === DeliveryStatus.ASSIGNED) ||
          (order.status === OrderStatus.OUT_FOR_DELIVERY &&
            newStatus === OrderStatus.DELIVERED &&
            assignment.status === DeliveryStatus.PICKED_UP)
        )
      ) {
        throw new ForbiddenException(
          'You cannot update this order through the delivery workflow',
        );
      }
    }
  }

}

function amountToCents(amount: string): bigint {
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount)) {
    throw new BadRequestException('Menu item has an invalid price');
  }

  const [whole, fraction = ''] = amount.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

function centsToAmount(cents: bigint): string {
  return `${cents / 100n}.${(cents % 100n).toString().padStart(2, '0')}`;
}

function resolveCustomizations(
  configuredGroups: MenuCustomizationGroup[],
  selections: CreateOrderCustomizationSelectionDto[],
): {
  totalCents: bigint;
  snapshot: Record<string, unknown>;
} {
  if (!Array.isArray(configuredGroups) || !Array.isArray(selections)) {
    throw new BadRequestException('Menu customization data is invalid');
  }
  if (
    selections.some(
      (selection) =>
        !selection ||
        typeof selection.groupId !== 'string' ||
        !Array.isArray(selection.optionIds) ||
        selection.optionIds.some((id) => typeof id !== 'string'),
    )
  ) {
    throw new BadRequestException('Customization selections are invalid');
  }

  const selectionsByGroup = new Map(
    selections.map((selection) => [selection.groupId, selection.optionIds]),
  );
  if (selectionsByGroup.size !== selections.length) {
    throw new BadRequestException('Duplicate customization groups are not allowed');
  }

  const selectedGroups: Array<{
    groupId: string;
    groupName: string;
    options: Array<{ optionId: string; name: string; price: string }>;
  }> = [];
  let totalCents = 0n;

  for (const group of configuredGroups) {
    if (
      !group ||
      typeof group.id !== 'string' ||
      typeof group.name !== 'string' ||
      !Number.isInteger(group.minSelections) ||
      !Number.isInteger(group.maxSelections) ||
      group.minSelections < 0 ||
      group.maxSelections < 1 ||
      group.maxSelections > 20 ||
      group.minSelections > group.maxSelections ||
      !Array.isArray(group.options) ||
      group.options.length === 0 ||
      group.maxSelections > group.options.length
    ) {
      throw new BadRequestException('Menu customization data is invalid');
    }

    const selectedIds = selectionsByGroup.get(group.id) ?? [];
    if (
      selectedIds.length < group.minSelections ||
      selectedIds.length > group.maxSelections ||
      new Set(selectedIds).size !== selectedIds.length
    ) {
      throw new BadRequestException(
        `Select between ${group.minSelections} and ${group.maxSelections} options for ${group.name}`,
      );
    }

    selectionsByGroup.delete(group.id);
    if (selectedIds.length === 0) {
      continue;
    }

    const selectedIdSet = new Set(selectedIds);
    const selectedOptions = group.options.filter(
      (option) => selectedIdSet.has(option.id),
    );
    if (
      selectedOptions.length !== selectedIds.length ||
      selectedOptions.some((option) => !option.isAvailable)
    ) {
      throw new BadRequestException(
        `One or more selected options for ${group.name} are unavailable`,
      );
    }

    const options = selectedOptions.map((option) => {
      const priceCents = amountToCents(option.price);
      totalCents += priceCents;
      return {
        optionId: option.id,
        name: option.name,
        price: centsToAmount(priceCents),
      };
    });
    selectedGroups.push({
      groupId: group.id,
      groupName: group.name,
      options,
    });
  }

  if (selectionsByGroup.size > 0) {
    throw new BadRequestException(
      'One or more selected customization groups are not available for this item',
    );
  }

  return {
    totalCents,
    snapshot: { groups: selectedGroups },
  };
}

function toRestaurantOrder(order: Order): RestaurantOrder {
  const assignment = order.deliveryAssignment ?? null;
  return {
    ...toPublicOrder(order),
    contactPhone: order.contactPhone,
    customerName: order.customer?.fullName?.trim() || 'Customer',
    table: order.table
      ? { id: order.table.id, label: order.table.label }
      : null,
    deliveryAssignment: assignment
      ? {
          id: assignment.id,
          status: assignment.status,
          deliveryPersonName:
            assignment.deliveryPerson?.fullName?.trim() || 'Delivery',
        }
      : null,
  };
}

function toPublicOrder(order: Order): PublicOrder {
  const payments = order.payments
    ?.slice()
    .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());
  const payment =
    payments?.find((candidate) => candidate.paymentStatus === PaymentStatus.PAID) ??
    payments?.at(-1);
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    discount: order.discount,
    total: order.total,
    paymentMethod: order.paymentMethod,
    paymentId: payment?.id ?? null,
    paymentStatus: payment?.paymentStatus ?? null,
    amountPaid: payment?.paidAt ? payment.amount : null,
    transactionReference:
      payment?.paidAt ? payment.gatewayReference : null,
    deliveryAddress: order.deliveryAddress,
    specialInstructions: order.specialInstructions,
    restaurant: {
      id: order.restaurant.id,
      name: order.restaurant.name,
      cuisine: order.restaurant.cuisine,
      city: order.restaurant.city,
    },
    items: (order.items ?? []).map((item) => ({
      id: item.id,
      menuItem: {
        id: item.menuItem.id,
        name: item.menuItem.name,
        imageUrl: item.menuItem.imageUrl,
      },
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      subtotal: item.subtotal,
      selectedCustomizations: item.selectedCustomizations,
    })),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}
