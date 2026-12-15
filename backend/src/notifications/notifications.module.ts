import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { OrdersModule } from '../orders/orders.module';
import { Notification } from './entities/notification.entity';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { OrderNotificationListener } from './order-notification.listener';

@Module({
  imports: [TypeOrmModule.forFeature([Notification]), AuthModule, OrdersModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, OrderNotificationListener],
  exports: [NotificationsService],
})
export class NotificationsModule {}
