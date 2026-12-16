import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { DeliveryAssignment } from '../../delivery/entities/delivery-assignment.entity';
import { Offer } from '../../offers/entities/offer.entity';
import { RestaurantTable } from '../../restaurants/entities/restaurant-table.entity';
import { OrderItem } from './order-item.entity';
import { OrderStatusLog } from './order-status-log.entity';
import { OrderStatus } from '../order-status.enum';
import { Restaurant } from '../../restaurants/entities/restaurant.entity';
import { User } from '../../users/entities/user.entity';
import { Payment } from '../../payments/entities/payment.entity';

export enum OrderPaymentMethod {
  CASH_ON_DELIVERY = 'CASH_ON_DELIVERY',
  ONLINE_CARD = 'ONLINE_CARD',
}

@Entity('orders')
@Index('UQ_orders_order_number', ['orderNumber'], { unique: true })
@Index('IDX_orders_customer_created_at', ['customer', 'createdAt'])
@Index('IDX_orders_restaurant_status_created_at', [
  'restaurant',
  'status',
  'createdAt',
])
@Check(
  'CHK_orders_amounts_nonnegative',
  '"subtotal" >= 0 AND "delivery_fee" >= 0 AND "discount" >= 0 AND "total" >= 0',
)
@Check(
  'CHK_orders_payment_method',
  '"payment_method" IS NULL OR "payment_method" IN (\'CASH_ON_DELIVERY\', \'ONLINE_CARD\')',
)
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => User, (user) => user.orders, { nullable: false })
  customer!: Relation<User>;

  @ManyToOne(() => Restaurant, (restaurant) => restaurant.orders, {
    nullable: false,
  })
  restaurant!: Relation<Restaurant>;

  @Column({ name: 'order_number', type: 'varchar', length: 40 })
  orderNumber!: string;

  @Column({
    type: 'enum',
    enum: OrderStatus,
    enumName: 'order_status_enum',
    default: OrderStatus.PENDING,
  })
  status!: OrderStatus;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  subtotal!: string;

  @Column({
    name: 'delivery_fee',
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 0,
  })
  deliveryFee!: string;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 0,
  })
  discount!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  total!: string;

  @ManyToOne(() => Offer, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'offer_id' })
  offer!: Relation<Offer | null>;

  @Column({ name: 'promo_code', type: 'varchar', length: 40, nullable: true })
  promoCode!: string | null;

  @ManyToOne(() => RestaurantTable, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'table_id' })
  table!: Relation<RestaurantTable | null>;

  @Column({ name: 'delivery_address', type: 'text' })
  deliveryAddress!: string;

  @Column({ name: 'contact_phone', type: 'varchar', length: 32, nullable: true })
  contactPhone!: string | null;

  @Column({
    name: 'payment_method',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  paymentMethod!: OrderPaymentMethod | null;

  @Column({ name: 'special_instructions', type: 'text', nullable: true })
  specialInstructions!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => OrderItem, (orderItem) => orderItem.order)
  items!: Relation<OrderItem[]>;

  @OneToMany(() => OrderStatusLog, (statusLog) => statusLog.order)
  statusLogs!: Relation<OrderStatusLog[]>;

  @OneToMany(() => Payment, (payment) => payment.order)
  payments!: Relation<Payment[]>;

  @OneToOne(
    () => DeliveryAssignment,
    (deliveryAssignment) => deliveryAssignment.order,
  )
  deliveryAssignment!: Relation<DeliveryAssignment | null>;
}
