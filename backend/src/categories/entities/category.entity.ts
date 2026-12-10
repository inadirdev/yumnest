import {
  Column,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { MenuItem } from '../../menu/entities/menu-item.entity';

@Entity('categories')
@Index('UQ_categories_name', ['name'], { unique: true })
@Index('IDX_categories_active', ['isActive'])
export class Category {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ name: 'image_url', type: 'text', nullable: true })
  imageUrl!: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @OneToMany(() => MenuItem, (menuItem) => menuItem.category)
  menuItems!: Relation<MenuItem[]>;
}
