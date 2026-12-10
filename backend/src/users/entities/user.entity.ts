import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { AuditLog } from '../../audit/entities/audit-log.entity';
import { DeliveryAssignment } from '../../delivery/entities/delivery-assignment.entity';
import { Order } from '../../orders/entities/order.entity';
import { Reservation } from '../../reservations/entities/reservation.entity';
import { Restaurant } from '../../restaurants/entities/restaurant.entity';
import { Review } from '../../reviews/entities/review.entity';
import { UserPreference } from '../../preferences/entities/user-preference.entity';

export enum UserRole {
  CUSTOMER = 'CUSTOMER',
  RESTAURANT = 'RESTAURANT',
  DELIVERY = 'DELIVERY',
  ADMIN = 'ADMIN',
}

@Entity('users')
@Index('UQ_users_email', ['email'], { unique: true })
@Index('IDX_users_role_active', ['role', 'isActive'])
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'full_name', type: 'varchar', length: 150 })
  fullName!: string;

  @Column({ type: 'varchar', length: 255 })
  email!: string;

  @Column({ type: 'varchar', length: 255 })
  password!: string;

  @Column({ type: 'varchar', length: 32, nullable: true })
  phone!: string | null;

  @Column({
    type: 'enum',
    enum: UserRole,
    enumName: 'user_role_enum',
    default: UserRole.CUSTOMER,
  })
  role!: UserRole;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => Restaurant, (restaurant) => restaurant.owner)
  restaurants!: Relation<Restaurant[]>;

  @OneToMany(() => Order, (order) => order.customer)
  orders!: Relation<Order[]>;

  @OneToMany(() => Reservation, (reservation) => reservation.customer)
  reservations!: Relation<Reservation[]>;

  @OneToMany(() => Review, (review) => review.customer)
  reviews!: Relation<Review[]>;

  @OneToMany(
    () => DeliveryAssignment,
    (deliveryAssignment) => deliveryAssignment.deliveryPerson,
  )
  deliveryAssignments!: Relation<DeliveryAssignment[]>;

  @OneToOne(
    () => UserPreference,
    (userPreference) => userPreference.user,
  )
  preferences!: Relation<UserPreference | null>;

  @OneToMany(() => AuditLog, (auditLog) => auditLog.user)
  auditLogs!: Relation<AuditLog[]>;
}
