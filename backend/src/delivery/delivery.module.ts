import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { Order } from '../orders/entities/order.entity';
import { User } from '../users/entities/user.entity';
import { DeliveryAssignment } from './entities/delivery-assignment.entity';
import { DeliveryRating } from './entities/delivery-rating.entity';
import { DeliveryController } from './delivery.controller';
import { DeliveryRatingsService } from './delivery-ratings.service';
import { DeliveryService } from './delivery.service';
import { OrdersModule } from '../orders/orders.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([DeliveryAssignment, DeliveryRating, Order, User]),
    AuthModule,
    OrdersModule,
  ],
  controllers: [DeliveryController],
  providers: [DeliveryService, DeliveryRatingsService],
})
export class DeliveryModule {}
