import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Order } from '../../orders/entities/order.entity';
import { User } from '../../users/entities/user.entity';

@Entity('delivery_ratings')
@Index('UQ_delivery_ratings_order', ['order'], { unique: true })
@Index('IDX_delivery_ratings_rider', ['deliveryPerson'])
@Check('CHK_delivery_ratings_rating_range', '"rating" >= 1 AND "rating" <= 5')
export class DeliveryRating {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @OneToOne(() => Order, { nullable: false })
  @JoinColumn({ name: 'order_id' })
  order!: Relation<Order>;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'customer_id' })
  customer!: Relation<User>;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'delivery_person_id' })
  deliveryPerson!: Relation<User>;

  @Column({ type: 'smallint' })
  rating!: number;

  @Column({ type: 'varchar', length: 500, nullable: true })
  comment!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
