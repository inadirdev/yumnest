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
import { MenuItem } from '../../menu/entities/menu-item.entity';
import { User } from '../../users/entities/user.entity';

export enum RecommendationEventType {
  IMPRESSION = 'IMPRESSION',
  CLICK = 'CLICK',
  ADD_TO_CART = 'ADD_TO_CART',
}

@Entity('recommendation_events')
@Index('IDX_recommendation_events_user_created', ['user', 'createdAt'])
export class RecommendationEvent {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: Relation<User>;

  @ManyToOne(() => MenuItem, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'menu_item_id' })
  menuItem!: Relation<MenuItem>;

  @Column({ name: 'event_type', type: 'varchar', length: 20 })
  eventType!: RecommendationEventType;

  @Column({ type: 'numeric', precision: 6, scale: 4, nullable: true })
  score!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
