import {
  Column,
  CreateDateColumn,
  Check,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Order } from '../../orders/entities/order.entity';
import { User } from '../../users/entities/user.entity';
import { PaymentStatus } from '../enums/payment-status.enum';

@Entity('payments')
@Check('CHK_payments_currency', '"currency" = \'PKR\'')
@Index('UQ_payments_customer_idempotency', ['customer', 'idempotencyKey'], {
  unique: true,
})
@Index('UQ_payments_gateway_reference', ['gateway', 'gatewayReference'], {
  unique: true,
  where: '"gateway_reference" IS NOT NULL',
})
@Index('IDX_payments_order_created_at', ['order', 'createdAt'])
@Index('IDX_payments_status_created_at', ['paymentStatus', 'createdAt'])
export class Payment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Order, (order) => order.payments, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'order_id' })
  order!: Relation<Order>;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'customer_id' })
  customer!: Relation<User>;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  amount!: string;

  @Column({ type: 'varchar', length: 3, default: 'PKR' })
  currency!: string;

  @Column({ name: 'payment_method', type: 'varchar', length: 32 })
  paymentMethod!: string;

  @Column({ name: 'payment_status', type: 'varchar', length: 16 })
  paymentStatus!: PaymentStatus;

  @Column({ type: 'varchar', length: 32 })
  gateway!: string;

  @Column({ name: 'gateway_reference', type: 'varchar', length: 128, nullable: true })
  gatewayReference!: string | null;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 64 })
  idempotencyKey!: string;

  @Column({ name: 'request_fingerprint', type: 'char', length: 64 })
  requestFingerprint!: string;

  @Column({ name: 'paid_at', type: 'timestamptz', nullable: true })
  paidAt!: Date | null;

  @Column({ name: 'failed_at', type: 'timestamptz', nullable: true })
  failedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}