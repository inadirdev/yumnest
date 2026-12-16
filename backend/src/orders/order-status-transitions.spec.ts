import { UserRole } from '../users/entities/user.entity';
import { OrderStatus } from './order-status.enum';
import { isAllowedOrderStatusTransition } from './order-status-transitions';

describe('Order status transitions', () => {
  it('allows the kitchen to confirm a pending order', () => {
    expect(
      isAllowedOrderStatusTransition(
        UserRole.RESTAURANT,
        OrderStatus.PENDING,
        OrderStatus.CONFIRMED,
      ),
    ).toBe(true);
  });

  it('prevents the kitchen from skipping preparation', () => {
    expect(
      isAllowedOrderStatusTransition(
        UserRole.RESTAURANT,
        OrderStatus.PENDING,
        OrderStatus.READY,
      ),
    ).toBe(false);
  });

  it.each([OrderStatus.DELIVERED, OrderStatus.CANCELLED])(
    'prevents reopening a %s order',
    (status) => {
      for (const role of [UserRole.RESTAURANT, UserRole.DELIVERY]) {
        expect(
          isAllowedOrderStatusTransition(role, status, OrderStatus.PENDING),
        ).toBe(false);
      }
    },
  );
});
