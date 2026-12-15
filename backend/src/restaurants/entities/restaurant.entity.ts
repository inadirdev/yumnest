import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { MenuItem } from '../../menu/entities/menu-item.entity';
import { Offer } from '../../offers/entities/offer.entity';
import { Order } from '../../orders/entities/order.entity';
import { Reservation } from '../../reservations/entities/reservation.entity';
import { Review } from '../../reviews/entities/review.entity';
import { User } from '../../users/entities/user.entity';

export enum RestaurantApproval {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity('restaurants')
@Index('IDX_restaurants_owner', ['owner'])
@Index('IDX_restaurants_city_active', ['city', 'isActive'])
@Index('IDX_restaurants_cuisine', ['cuisine'])
@Check('CHK_restaurants_rating_range', '"rating" >= 0 AND "rating" <= 5')
export class Restaurant {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => User, (user) => user.restaurants, { nullable: false })
  owner!: Relation<User>;

  @Column({ type: 'varchar', length: 160 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ type: 'varchar', length: 100 })
  cuisine!: string;

  @Column({ type: 'text' })
  address!: string;

  @Column({ type: 'varchar', length: 120 })
  city!: string;

  @Column({ type: 'varchar', length: 32, nullable: true })
  phone!: string | null;

  @Column({ name: 'image_url', type: 'text', nullable: true })
  imageUrl!: string | null;

  @Column({ type: 'numeric', precision: 2, scale: 1, default: 0 })
  rating!: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({
    name: 'approval_status',
    type: 'varchar',
    length: 20,
    default: RestaurantApproval.APPROVED,
  })
  approvalStatus!: RestaurantApproval;

  @Column({ name: 'opens_at', type: 'time', nullable: true })
  opensAt!: string | null;

  @Column({ name: 'closes_at', type: 'time', nullable: true })
  closesAt!: string | null;

  @Column({
    type: 'numeric',
    precision: 9,
    scale: 6,
    nullable: true,
  })
  latitude!: string | null;

  @Column({
    type: 'numeric',
    precision: 9,
    scale: 6,
    nullable: true,
  })
  longitude!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => MenuItem, (menuItem) => menuItem.restaurant)
  menuItems!: Relation<MenuItem[]>;

  @OneToMany(() => Order, (order) => order.restaurant)
  orders!: Relation<Order[]>;

  @OneToMany(() => Reservation, (reservation) => reservation.restaurant)
  reservations!: Relation<Reservation[]>;

  @OneToMany(() => Review, (review) => review.restaurant)
  reviews!: Relation<Review[]>;

  @OneToMany(() => Offer, (offer) => offer.restaurant)
  offers!: Relation<Offer[]>;
}
