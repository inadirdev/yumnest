import { Injectable, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { OrderEvents } from './order-events';
import { UsersService } from '../users/users.service';
import { UserSessionRegistry } from '../users/user-session-registry.service';

@WebSocketGateway({
  namespace: '/orders',
  cors: {
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  },
})
@Injectable()
export class OrdersGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit
{
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly orderEvents: OrderEvents,
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
    private readonly userSessions: UserSessionRegistry,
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

  async handleConnection(client: Socket) {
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
      const user = await this.usersService.findById(payload.sub);
      if (!user?.isActive) {
        client.disconnect();
        return;
      }
      await client.join(`user:${payload.sub}`);
      this.userSessions.register(payload.sub, client.id, () =>
        client.disconnect(true),
      );
      const currentUser = await this.usersService.findById(payload.sub);
      if (!currentUser?.isActive) {
        this.userSessions.unregister(client.id);
        client.disconnect();
      }
    } catch {
      this.userSessions.unregister(client.id);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    this.userSessions.unregister(client.id);
  }
}
