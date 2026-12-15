import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Restaurant } from './restaurant.entity';

@Entity('restaurant_tables')
@Index('UQ_restaurant_tables_token', ['qrToken'], { unique: true })
@Index('UQ_restaurant_tables_label', ['restaurant', 'label'], { unique: true })
@Check('CHK_restaurant_tables_seats', '"seats" > 0')
export class RestaurantTable {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Restaurant, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'restaurant_id' })
  restaurant!: Relation<Restaurant>;

  @Column({ type: 'varchar', length: 40 })
  label!: string;

  @Column({ name: 'qr_token', type: 'varchar', length: 64 })
  qrToken!: string;

  @Column({ type: 'integer' })
  seats!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
