import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Order } from '../../orders/entities/order.entity';
import { User } from '../../users/entities/user.entity';

export enum DeliveryStatus {
  ASSIGNED = 'ASSIGNED',
  PICKED_UP = 'PICKED_UP',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
}

@Entity('delivery_assignments')
@Index('IDX_delivery_assignments_person_status', [
  'deliveryPerson',
  'status',
])
export class DeliveryAssignment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @OneToOne(() => Order, (order) => order.deliveryAssignment, {
    nullable: false,
  })
  @JoinColumn({ name: 'order_id' })
  order!: Relation<Order>;

  @ManyToOne(
    () => User,
    (user) => user.deliveryAssignments,
    { nullable: false },
  )
  @JoinColumn({ name: 'delivery_person_id' })
  deliveryPerson!: Relation<User>;

  @Column({
    type: 'enum',
    enum: DeliveryStatus,
    enumName: 'delivery_status_enum',
    default: DeliveryStatus.ASSIGNED,
  })
  status!: DeliveryStatus;

  @CreateDateColumn({ name: 'assigned_at', type: 'timestamptz' })
  assignedAt!: Date;

  @Column({ name: 'picked_up_at', type: 'timestamptz', nullable: true })
  pickedUpAt!: Date | null;

  @Column({ name: 'delivered_at', type: 'timestamptz', nullable: true })
  deliveredAt!: Date | null;
}
