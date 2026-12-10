import { UserRole } from '../users/entities/user.entity';
import { OrderStatus } from './order-status.enum';

const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  [OrderStatus.PREPARING]: [OrderStatus.READY, OrderStatus.CANCELLED],
  [OrderStatus.READY]: [
    OrderStatus.OUT_FOR_DELIVERY,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.OUT_FOR_DELIVERY]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCELLED]: [],
};

const RESTAURANT_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  ...ORDER_TRANSITIONS,
  [OrderStatus.READY]: [OrderStatus.CANCELLED],
  [OrderStatus.OUT_FOR_DELIVERY]: [],
};

export function isAllowedOrderStatusTransition(
  role: UserRole,
  currentStatus: OrderStatus,
  newStatus: OrderStatus,
): boolean {
  const allowedTransitions =
    role === UserRole.RESTAURANT
      ? RESTAURANT_TRANSITIONS[currentStatus]
      : ORDER_TRANSITIONS[currentStatus];

  return allowedTransitions.includes(newStatus);
}
