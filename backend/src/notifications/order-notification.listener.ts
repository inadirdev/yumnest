import { Injectable, OnModuleInit } from '@nestjs/common';
import { OrderEvents } from '../orders/order-events';
import { NotificationsService } from './notifications.service';

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'placed',
  CONFIRMED: 'confirmed',
  PREPARING: 'being prepared',
  READY: 'ready',
  OUT_FOR_DELIVERY: 'out for delivery',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
};

@Injectable()
export class OrderNotificationListener implements OnModuleInit {
  constructor(
    private readonly orderEvents: OrderEvents,
    private readonly notificationsService: NotificationsService,
  ) {}

  onModuleInit() {
    this.orderEvents.subscribe((event) => {
      const label = STATUS_LABELS[event.status] ?? event.status;
      void Promise.all([
        this.notificationsService.notify(
          event.customerId,
          'Order update',
          `Order ${event.orderNumber} is ${label}.`,
        ),
        this.notificationsService.notify(
          event.ownerId,
          'Kitchen update',
          `Order ${event.orderNumber} is ${label}.`,
        ),
        this.notificationsService.notify(
          event.riderId,
          'Delivery update',
          `Order ${event.orderNumber} is ${label}.`,
        ),
      ]);
    });
  }
}
