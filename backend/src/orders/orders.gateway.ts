import { Injectable, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { OrderEvents } from './order-events';

@WebSocketGateway({
  namespace: '/orders',
  cors: {
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  },
})
@Injectable()
export class OrdersGateway implements OnGatewayConnection, OnModuleInit {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly orderEvents: OrderEvents,
    private readonly jwtService: JwtService,
  ) {}

  onModuleInit() {
    this.orderEvents.subscribe((event) => {
      const payload = {
        orderId: event.orderId,
        orderNumber: event.orderNumber,
        status: event.status,
      };
      for (const userId of [event.customerId, event.ownerId, event.riderId]) {
        if (userId) {
          this.server.to(`user:${userId}`).emit('order.status', payload);
        }
      }
    });
  }

  handleConnection(client: Socket) {
    const token = client.handshake.auth?.token;
    if (typeof token !== 'string' || token.length === 0) {
      client.disconnect();
      return;
    }
    try {
      const payload = this.jwtService.verify<{ sub?: string }>(token);
      if (typeof payload.sub !== 'string') {
        client.disconnect();
        return;
      }
      void client.join(`user:${payload.sub}`);
    } catch {
      client.disconnect();
    }
  }
}
