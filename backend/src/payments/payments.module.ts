import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { OrdersModule } from '../orders/orders.module';
import { Order } from '../orders/entities/order.entity';
import { Payment } from './entities/payment.entity';
import { PaymentWebhookEvent } from './entities/payment-webhook-event.entity';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { PaymentReconciliationService } from './payment-reconciliation.service';
import { SafepayService } from './safepay.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Order, Payment, PaymentWebhookEvent]),
    AuthModule,
    OrdersModule,
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService, SafepayService, PaymentReconciliationService],
  exports: [PaymentsService],
})
export class PaymentsModule {}