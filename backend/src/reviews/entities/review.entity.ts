import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Restaurant } from '../../restaurants/entities/restaurant.entity';
import { User } from '../../users/entities/user.entity';

@Entity('reviews')
@Index('UQ_reviews_customer_restaurant', ['customer', 'restaurant'], {
  unique: true,
})
@Index('IDX_reviews_restaurant_created_at', ['restaurant', 'createdAt'])
@Check('CHK_reviews_rating_range', '"rating" >= 1 AND "rating" <= 5')
export class Review {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => User, (user) => user.reviews, { nullable: false })
  customer!: Relation<User>;

  @ManyToOne(() => Restaurant, (restaurant) => restaurant.reviews, {
    nullable: false,
  })
  restaurant!: Relation<Restaurant>;

  @Column({ type: 'smallint' })
  rating!: number;

  @Column({ type: 'text', nullable: true })
  comment!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
