import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { OrderStatus } from '../order-status.enum';
import { Order } from './order.entity';

@Entity('order_status_logs')
@Index('IDX_order_status_logs_order_changed_at', ['order', 'changedAt'])
export class OrderStatusLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Order, (order) => order.statusLogs, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'order_id' })
  order!: Relation<Order>;

  @Column({
    type: 'enum',
    enum: OrderStatus,
    enumName: 'order_status_enum',
  })
  status!: OrderStatus;

  @Column({ type: 'text', nullable: true })
  note!: string | null;

  @CreateDateColumn({ name: 'changed_at', type: 'timestamptz' })
  changedAt!: Date;
}
