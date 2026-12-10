import {
  Check,
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('user_preferences')
@Check(
  'CHK_user_preferences_price_range',
  '"min_price" IS NULL OR "max_price" IS NULL OR "min_price" <= "max_price"',
)
@Check(
  'CHK_user_preferences_nonnegative_prices',
  '("min_price" IS NULL OR "min_price" >= 0) AND ("max_price" IS NULL OR "max_price" >= 0)',
)
export class UserPreference {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @OneToOne(() => User, (user) => user.preferences, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user!: Relation<User>;

  @Column({
    name: 'preferred_cuisines',
    type: 'text',
    array: true,
    default: () => "'{}'",
  })
  preferredCuisines!: string[];

  @Column({
    name: 'dietary_restrictions',
    type: 'text',
    array: true,
    default: () => "'{}'",
  })
  dietaryRestrictions!: string[];

  @Column({
    name: 'min_price',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
  })
  minPrice!: string | null;

  @Column({
    name: 'max_price',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
  })
  maxPrice!: string | null;
}
