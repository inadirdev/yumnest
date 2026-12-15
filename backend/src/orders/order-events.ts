import { Injectable } from '@nestjs/common';
import { OrderStatus } from './order-status.enum';

export interface OrderStatusEvent {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  customerId: string | null;
  ownerId: string | null;
  riderId: string | null;
}

type OrderListener = (event: OrderStatusEvent) => void | Promise<void>;

@Injectable()
export class OrderEvents {
  private readonly listeners = new Set<OrderListener>();

  subscribe(listener: OrderListener) {
    this.listeners.add(listener);
  }

  publish(event: OrderStatusEvent) {
    for (const listener of this.listeners) {
      Promise.resolve(listener(event)).catch(() => undefined);
    }
  }
}
