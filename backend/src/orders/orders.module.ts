import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { RecommendationsModule } from '../recommendations/recommendations.module';
import { DeliveryAssignment } from '../delivery/entities/delivery-assignment.entity';
import { Restaurant } from '../restaurants/entities/restaurant.entity';
import { User } from '../users/entities/user.entity';
import { UsersModule } from '../users/users.module';
import { OrdersController } from './orders.controller';
import { OrderItem } from './entities/order-item.entity';
import { OrderStatusLog } from './entities/order-status-log.entity';
import { Order } from './entities/order.entity';
import { OrderEvents } from './order-events';
import { OrdersGateway } from './orders.gateway';
import { OrdersService } from './orders.service';
import { Payment } from '../payments/entities/payment.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Order,
      OrderItem,
      OrderStatusLog,
      Payment,
      Restaurant,
      User,
      DeliveryAssignment,
    ]),
    AuthModule,
    UsersModule,
    RecommendationsModule,
  ],
  controllers: [OrdersController],
  providers: [OrdersService, OrderEvents, OrdersGateway],
  exports: [OrdersService, OrderEvents],
})
export class OrdersModule {}
