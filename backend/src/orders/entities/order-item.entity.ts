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
import { MenuItem } from '../../menu/entities/menu-item.entity';
import { Order } from './order.entity';

@Entity('order_items')
@Index('IDX_order_items_order', ['order'])
@Index('IDX_order_items_menu_item', ['menuItem'])
@Check('CHK_order_items_quantity_positive', '"quantity" > 0')
@Check(
  'CHK_order_items_amounts_nonnegative',
  '"unit_price" >= 0 AND "subtotal" >= 0',
)
export class OrderItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Order, (order) => order.items, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'order_id' })
  order!: Relation<Order>;

  @ManyToOne(() => MenuItem, (menuItem) => menuItem.orderItems, {
    nullable: false,
  })
  @JoinColumn({ name: 'menu_item_id' })
  menuItem!: Relation<MenuItem>;

  @Column({ type: 'integer' })
  quantity!: number;

  @Column({ name: 'unit_price', type: 'numeric', precision: 10, scale: 2 })
  unitPrice!: string;

  @Column({
    name: 'selected_customizations',
    type: 'jsonb',
    default: () => "'{}'::jsonb",
  })
  selectedCustomizations!: Record<string, unknown>;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  subtotal!: string;
}
