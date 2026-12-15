import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { RestaurantTable } from '../../restaurants/entities/restaurant-table.entity';
import { Restaurant } from '../../restaurants/entities/restaurant.entity';
import { User } from '../../users/entities/user.entity';

export enum ReservationStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
  NO_SHOW = 'NO_SHOW',
}

@Entity('reservations')
@Index('IDX_reservations_restaurant_date_time', [
  'restaurant',
  'reservationDate',
  'reservationTime',
])
@Index('IDX_reservations_customer_date', ['customer', 'reservationDate'])
@Check('CHK_reservations_party_size_positive', '"party_size" > 0')
export class Reservation {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => User, (user) => user.reservations, { nullable: false })
  customer!: Relation<User>;

  @ManyToOne(() => Restaurant, (restaurant) => restaurant.reservations, {
    nullable: false,
  })
  restaurant!: Relation<Restaurant>;

  @ManyToOne(() => RestaurantTable, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'table_id' })
  table!: Relation<RestaurantTable | null>;

  @Column({ name: 'reservation_date', type: 'date' })
  reservationDate!: string;

  @Column({ name: 'reservation_time', type: 'time' })
  reservationTime!: string;

  @Column({ name: 'party_size', type: 'integer' })
  partySize!: number;

  @Column({
    type: 'enum',
    enum: ReservationStatus,
    enumName: 'reservation_status_enum',
    default: ReservationStatus.PENDING,
  })
  status!: ReservationStatus;

  @Column({ name: 'special_request', type: 'text', nullable: true })
  specialRequest!: string | null;
}
