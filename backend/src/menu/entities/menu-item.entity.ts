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
import { Category } from '../../categories/entities/category.entity';
import { OrderItem } from '../../orders/entities/order-item.entity';
import { Restaurant } from '../../restaurants/entities/restaurant.entity';

export interface MenuCustomizationOption {
  id: string;
  name: string;
  price: string;
  isAvailable: boolean;
}

export interface MenuCustomizationGroup {
  id: string;
  name: string;
  minSelections: number;
  maxSelections: number;
  options: MenuCustomizationOption[];
}

@Entity('menu_items')
@Index('IDX_menu_items_restaurant_available', ['restaurant', 'isAvailable'])
@Index('IDX_menu_items_category', ['category'])
@Check('CHK_menu_items_price_nonnegative', '"price" >= 0')
@Check(
  'CHK_menu_items_preparation_time_nonnegative',
  '"preparation_time" >= 0',
)
export class MenuItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Restaurant, (restaurant) => restaurant.menuItems, {
    nullable: false,
  })
  restaurant!: Relation<Restaurant>;

  @ManyToOne(() => Category, (category) => category.menuItems, {
    nullable: false,
  })
  category!: Relation<Category>;

  @Column({ type: 'varchar', length: 160 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ type: 'numeric', precision: 10, scale: 2 })
  price!: string;

  @Column({ name: 'image_url', type: 'text', nullable: true })
  imageUrl!: string | null;

  @Column({ name: 'preparation_time', type: 'integer' })
  preparationTime!: number;

  @Column({ name: 'is_available', type: 'boolean', default: true })
  isAvailable!: boolean;

  @Column({
    name: 'dietary_tags',
    type: 'text',
    array: true,
    default: () => "'{}'",
  })
  dietaryTags!: string[];

  @Column({
    name: 'customization_groups',
    type: 'jsonb',
    default: () => "'[]'::jsonb",
  })
  customizationGroups!: MenuCustomizationGroup[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => OrderItem, (orderItem) => orderItem.menuItem)
  orderItems!: Relation<OrderItem[]>;
}
