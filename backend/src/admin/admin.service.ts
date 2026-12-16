import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  EntityManager,
  EntityTarget,
  ObjectLiteral,
  QueryFailedError,
  Repository,
} from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { AuditService } from '../audit/audit.service';
import { AuditLog } from '../audit/entities/audit-log.entity';
import { DeliveryRating } from '../delivery/entities/delivery-rating.entity';
import {
  DeliveryAssignment,
  DeliveryStatus,
} from '../delivery/entities/delivery-assignment.entity';
import { Notification } from '../notifications/entities/notification.entity';
import { Order } from '../orders/entities/order.entity';
import { OrderStatus } from '../orders/order-status.enum';
import { UserPreference } from '../preferences/entities/user-preference.entity';
import { RecommendationEvent } from '../recommendations/entities/recommendation-event.entity';
import { Reservation, ReservationStatus } from '../reservations/entities/reservation.entity';
import {
  Restaurant,
  RestaurantApproval,
} from '../restaurants/entities/restaurant.entity';
import { Review } from '../reviews/entities/review.entity';
import { User, UserRole } from '../users/entities/user.entity';
import { UserSessionRegistry } from '../users/user-session-registry.service';
import {
  AdminPageQueryDto,
  CreateStaffUserAdminDto,
  UpdateUserAdminDto,
} from './dto/admin.dto';

const BCRYPT_ROUNDS = 12;
const ADMIN_USER_MUTATION_LOCK = 78120419;

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Restaurant)
    private readonly restaurantsRepository: Repository<Restaurant>,
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
    private readonly auditService: AuditService,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly userSessions: UserSessionRegistry,
  ) {}

  async stats() {
    const [users, userAccounts, orders, restaurants] = await Promise.all([
      this.usersRepository
        .createQueryBuilder('user')
        .select('user.role', 'role')
        .addSelect('COUNT(user.id)', 'count')
        .groupBy('user.role')
        .getRawMany<{ role: UserRole; count: string }>(),
      this.usersRepository
        .createQueryBuilder('user')
        .select('COUNT(user.id)', 'total')
        .addSelect(
          'COUNT(user.id) FILTER (WHERE user.isActive = true)',
          'active',
        )
        .getRawOne<{ total: string; active: string }>(),
      this.ordersRepository
        .createQueryBuilder('order')
        .select('COUNT(order.id)', 'count')
        .addSelect(
          `COALESCE(SUM(CASE WHEN order.status <> :cancelled THEN order.total ELSE 0 END), 0)`,
          'revenue',
        )
        .setParameters({
          cancelled: OrderStatus.CANCELLED,
          onlineCard: 'ONLINE_CARD',
        })
        .where(
          `(order.paymentMethod IS DISTINCT FROM :onlineCard OR EXISTS (
            SELECT 1 FROM payments paid_payment
            WHERE paid_payment.order_id = order.id
            AND paid_payment.payment_status = 'PAID'
          ))`,
        )
        .getRawOne<{ count: string; revenue: string }>(),
      this.restaurantsRepository
        .createQueryBuilder('restaurant')
        .select('restaurant.approvalStatus', 'status')
        .addSelect('COUNT(restaurant.id)', 'count')
        .groupBy('restaurant.approvalStatus')
        .getRawMany<{ status: RestaurantApproval; count: string }>(),
    ]);
    return {
      users: users.map((row) => ({ role: row.role, count: Number(row.count) })),
      userAccounts: {
        total: Number(userAccounts?.total ?? 0),
        active: Number(userAccounts?.active ?? 0),
        inactive:
          Number(userAccounts?.total ?? 0) - Number(userAccounts?.active ?? 0),
      },
      orders: Number(orders?.count ?? 0),
      revenue: formatDecimalAmount(orders?.revenue ?? '0'),
      restaurants: restaurants.map((row) => ({
        status: row.status,
        count: Number(row.count),
      })),
      pendingRestaurants: Number(
        restaurants.find((row) => row.status === RestaurantApproval.PENDING)
          ?.count ?? 0,
      ),
    };
  }

  async listUsers(
    page: number,
    limit: number,
    filters: Pick<
      AdminPageQueryDto,
      'search' | 'role' | 'isActive' | 'staffOnly' | 'sortBy' | 'sortOrder'
    > = {},
  ) {
    const query = this.usersRepository.createQueryBuilder('user');
    if (filters.search?.trim()) {
      query.andWhere(
        '(user.fullName ILIKE :search OR user.email ILIKE :search OR COALESCE(user.phone, \'\') ILIKE :search)',
        { search: `%${filters.search.trim()}%` },
      );
    }
    if (filters.role) query.andWhere('user.role = :role', { role: filters.role });
    if (filters.staffOnly) {
      query.andWhere('user.role IN (:...staffRoles)', {
        staffRoles: [UserRole.RESTAURANT, UserRole.DELIVERY, UserRole.ADMIN],
      });
    }
    if (filters.isActive !== undefined) {
      query.andWhere('user.isActive = :isActive', {
        isActive: filters.isActive,
      });
    }
    const [users, total] = await query
      .orderBy(
        `user.${filters.sortBy === 'fullName' ? 'fullName' : 'createdAt'}`,
        filters.sortOrder ?? 'DESC',
      )
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return {
      data: users.map((user) => ({
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async createStaffUser(adminId: string, input: CreateStaffUserAdminDto) {
    const email = input.email.trim().toLowerCase();
    if (await this.usersRepository.findOneBy({ email })) {
      throw new ConflictException('Email is already registered');
    }

    const user = this.usersRepository.create({
      fullName: input.fullName.trim(),
      email,
      password: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
      phone: input.phone?.trim() || null,
      role: input.role,
      isActive: true,
    });

    let saved: User;
    try {
      saved = await this.usersRepository.save(user);
    } catch (error) {
      if (isEmailUniqueViolation(error)) {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }

    await this.auditService.record({
      userId: adminId,
      action: 'user.create',
      entityType: 'user',
      entityId: saved.id,
      details: { email: saved.email, role: saved.role },
    });

    return {
      id: saved.id,
      fullName: saved.fullName,
      email: saved.email,
      phone: saved.phone,
      role: saved.role,
      isActive: saved.isActive,
      createdAt: saved.createdAt,
    };
  }

  async updateUser(adminId: string, userId: string, input: UpdateUserAdminDto) {
    if (input.role === undefined && input.isActive === undefined) {
      throw new BadRequestException('Choose a role or an active state.');
    }
    const result = await this.dataSource.transaction(async (manager) => {
      await this.lockAdminMutations(manager);
      const users = manager.getRepository(User);
      const user = await users.findOne({
        where: { id: userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new NotFoundException('User not found');

      const nextRole = input.role ?? user.role;
      const nextIsActive = input.isActive ?? user.isActive;
      if (user.id === adminId && nextRole !== UserRole.ADMIN) {
        throw new BadRequestException('You cannot change your own admin role.');
      }
      if (user.id === adminId && !nextIsActive) {
        throw new BadRequestException(
          'You cannot deactivate your own admin account.',
        );
      }
      await this.ensureActiveAdministratorRemains(
        manager,
        user,
        nextRole,
        nextIsActive,
      );
      if (user.isActive && !nextIsActive) {
        await this.ensureNoOngoingResponsibilities(manager, user);
      }

      const previousRole = user.role;
      const previousIsActive = user.isActive;
      const roleChanged = nextRole !== previousRole;
      const statusChanged = nextIsActive !== previousIsActive;
      if (!roleChanged && !statusChanged) {
        return { user, statusChanged: false };
      }

      user.role = nextRole;
      user.isActive = nextIsActive;
      const saved = await users.save(user);
      if (roleChanged) {
        await this.auditService.recordInTransaction(manager, {
          userId: adminId,
          action: 'user.role.update',
          entityType: 'user',
          entityId: saved.id,
          details: { previousRole, role: saved.role },
        });
      }
      if (statusChanged) {
        await this.auditService.recordInTransaction(manager, {
          userId: adminId,
          action: saved.isActive ? 'user.activate' : 'user.deactivate',
          entityType: 'user',
          entityId: saved.id,
          details: {
            previousStatus: previousIsActive ? 'active' : 'inactive',
            updatedStatus: saved.isActive ? 'active' : 'inactive',
          },
        });
      }
      return { user: saved, statusChanged: statusChanged && !saved.isActive };
    });
    if (result.statusChanged) this.userSessions.disconnectUser(userId);
    return this.toAdminUser(result.user);
  }

  async setUserStatus(adminId: string, userId: string, isActive: boolean) {
    const user = await this.updateUser(adminId, userId, { isActive });
    return {
      message: isActive
        ? 'Account activated successfully.'
        : 'Account deactivated successfully.',
      user,
    };
  }

  async getUserDetails(adminId: string, userId: string) {
    const user = await this.usersRepository.findOneBy({ id: userId });
    if (!user) throw new NotFoundException('User not found');
    const dependencies = await this.getUserDependencies(
      this.dataSource.manager,
      userId,
    );
    const blockers = [
      ['ownedRestaurants', 'owned restaurants'],
      ['customerOrders', 'customer order history'],
      ['deliveryAssignments', 'delivery assignment history'],
      ['reservations', 'reservation history'],
      ['restaurantReviews', 'restaurant reviews'],
      ['deliveryRatingsGiven', 'delivery ratings submitted'],
      ['deliveryRatingsReceived', 'delivery ratings received'],
    ] as const;
    const blockedBy: string[] = blockers
      .filter(([key]) => dependencies[key] > 0)
      .map(([, label]) => label);
    if (user.id === adminId) blockedBy.push('self-deletion is not permitted');
    if (
      user.role === UserRole.ADMIN &&
      user.isActive &&
      (await this.usersRepository.countBy({ role: UserRole.ADMIN, isActive: true })) <= 1
    ) {
      blockedBy.push('at least one active administrator must remain');
    }
    return {
      user: this.toAdminUser(user),
      canDelete: blockedBy.length === 0,
      blockers: blockedBy,
      dependencies,
    };
  }

  async deleteUser(adminId: string, userId: string) {
    try {
      const deleted = await this.dataSource.transaction(async (manager) => {
        await this.lockAdminMutations(manager);
        const users = manager.getRepository(User);
        const user = await users.findOne({
          where: { id: userId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!user) throw new NotFoundException('User not found');
        if (userId === adminId) {
          throw new BadRequestException(
            'You cannot permanently delete your own administrator account.',
          );
        }
        await this.ensureActiveAdministratorRemains(
          manager,
          user,
          user.role,
          false,
        );
        const dependencies = await this.getUserDependencies(manager, userId);
        const blocked = this.getDeletionBlockers(dependencies);
        if (blocked.length) {
          throw new ConflictException(
            `Cannot delete this account because it has ${blocked.join(', ')}. Deactivate the account instead.`,
          );
        }

        await manager.query('DELETE FROM "user_preferences" WHERE "user_id" = $1', [userId]);
        await manager.query('DELETE FROM "recommendation_events" WHERE "user_id" = $1', [userId]);
        await manager.query('DELETE FROM "notifications" WHERE "user_id" = $1', [userId]);
        await this.auditService.recordInTransaction(manager, {
          userId: adminId,
          action: 'user.delete',
          entityType: 'user',
          entityId: userId,
          details: { role: user.role, previousStatus: user.isActive ? 'active' : 'inactive' },
        });
        await users.delete(userId);
        return { id: userId, message: 'User deleted successfully.' };
      });
      this.userSessions.disconnectUser(userId);
      return deleted;
    } catch (error) {
      if (error instanceof QueryFailedError) {
        throw new ConflictException(
          'This account has related records that prevent permanent deletion. Deactivate the account instead.',
        );
      }
      throw error;
    }
  }

  private async lockAdminMutations(manager: EntityManager) {
    await manager.query('SELECT pg_advisory_xact_lock($1)', [
      ADMIN_USER_MUTATION_LOCK,
    ]);
  }

  private async ensureActiveAdministratorRemains(
    manager: EntityManager,
    user: User,
    nextRole: UserRole,
    nextIsActive: boolean,
  ) {
    const removesActiveAdministrator =
      user.role === UserRole.ADMIN &&
      user.isActive &&
      (nextRole !== UserRole.ADMIN || !nextIsActive);
    if (!removesActiveAdministrator) return;

    const activeAdministrators = await manager
      .getRepository(User)
      .countBy({ role: UserRole.ADMIN, isActive: true });
    if (activeAdministrators <= 1) {
      throw new ConflictException(
        'The last active administrator cannot be deactivated, demoted, or deleted.',
      );
    }
  }

  private async ensureNoOngoingResponsibilities(
    manager: EntityManager,
    user: User,
  ) {
    const responsibilities: string[] = [];
    if (user.role === UserRole.DELIVERY) {
      const activeAssignments = await manager
        .getRepository(DeliveryAssignment)
        .createQueryBuilder('assignment')
        .innerJoin('assignment.deliveryPerson', 'rider')
        .where('rider.id = :userId', { userId: user.id })
        .andWhere('assignment.status IN (:...statuses)', {
          statuses: [DeliveryStatus.ASSIGNED, DeliveryStatus.PICKED_UP],
        })
        .getCount();
      if (activeAssignments) responsibilities.push('active delivery assignments');
    }

    if (user.role === UserRole.RESTAURANT) {
      const activeRestaurants = await manager
        .getRepository(Restaurant)
        .createQueryBuilder('restaurant')
        .innerJoin('restaurant.owner', 'owner')
        .where('owner.id = :userId', { userId: user.id })
        .andWhere('restaurant.isActive = true')
        .getCount();
      const openOrders = await manager
        .getRepository(Order)
        .createQueryBuilder('order')
        .innerJoin('order.restaurant', 'restaurant')
        .innerJoin('restaurant.owner', 'owner')
        .where('owner.id = :userId', { userId: user.id })
        .andWhere('order.status NOT IN (:...terminalStatuses)', {
          terminalStatuses: [OrderStatus.DELIVERED, OrderStatus.CANCELLED],
        })
        .getCount();
      const upcomingReservations = await manager
        .getRepository(Reservation)
        .createQueryBuilder('reservation')
        .innerJoin('reservation.restaurant', 'restaurant')
        .innerJoin('restaurant.owner', 'owner')
        .where('owner.id = :userId', { userId: user.id })
        .andWhere('reservation.status IN (:...statuses)', {
          statuses: [ReservationStatus.PENDING, ReservationStatus.CONFIRMED],
        })
        .andWhere(
          "reservation.reservationDate >= (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Karachi')::date",
        )
        .getCount();
      if (activeRestaurants) responsibilities.push('active restaurants');
      if (openOrders) responsibilities.push('open restaurant orders');
      if (upcomingReservations) responsibilities.push('upcoming reservations');
    }

    if (responsibilities.length) {
      throw new ConflictException(
        `This account cannot be deactivated while it has ${responsibilities.join(', ')}. Complete or reassign these responsibilities first.`,
      );
    }
  }

  private async getUserDependencies(manager: EntityManager, userId: string) {
    const [
      ownedRestaurants,
      customerOrders,
      deliveryAssignments,
      reservations,
      restaurantReviews,
      deliveryRatingsGiven,
      deliveryRatingsReceived,
      preferences,
      recommendationEvents,
      auditLogEntries,
      notifications,
    ] = await Promise.all([
      countRelation(manager, Restaurant, 'restaurant', 'owner', userId),
      countRelation(manager, Order, 'order', 'customer', userId),
      countRelation(
        manager,
        DeliveryAssignment,
        'assignment',
        'deliveryPerson',
        userId,
      ),
      countRelation(manager, Reservation, 'reservation', 'customer', userId),
      countRelation(manager, Review, 'review', 'customer', userId),
      countRelation(manager, DeliveryRating, 'rating', 'customer', userId),
      countRelation(manager, DeliveryRating, 'rating', 'deliveryPerson', userId),
      countRelation(manager, UserPreference, 'preference', 'user', userId),
      countRelation(
        manager,
        RecommendationEvent,
        'event',
        'user',
        userId,
      ),
      countRelation(manager, AuditLog, 'log', 'user', userId),
      countRelation(manager, Notification, 'notification', 'user', userId),
    ]);
    return {
      ownedRestaurants,
      customerOrders,
      deliveryAssignments,
      reservations,
      restaurantReviews,
      deliveryRatingsGiven,
      deliveryRatingsReceived,
      preferences,
      recommendationEvents,
      auditLogEntries,
      notifications,
    };
  }

  private getDeletionBlockers(dependencies: Awaited<ReturnType<AdminService['getUserDependencies']>>) {
    const descriptions: Array<[keyof typeof dependencies, string]> = [
      ['ownedRestaurants', 'associated restaurants'],
      ['customerOrders', 'order history'],
      ['deliveryAssignments', 'delivery assignment history'],
      ['reservations', 'reservation history'],
      ['restaurantReviews', 'restaurant reviews'],
      ['deliveryRatingsGiven', 'delivery ratings submitted'],
      ['deliveryRatingsReceived', 'delivery ratings received'],
    ];
    return descriptions
      .filter(([key]) => dependencies[key] > 0)
      .map(([, description]) => description);
  }

  private toAdminUser(user: User) {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };
  }

  async listRestaurants(
    page: number,
    limit: number,
    filters: Pick<AdminPageQueryDto, 'search' | 'approvalStatus'> = {},
  ) {
    const query = this.restaurantsRepository
      .createQueryBuilder('restaurant')
      .leftJoinAndSelect('restaurant.owner', 'owner');
    if (filters.search?.trim()) {
      query.andWhere(
        '(restaurant.name ILIKE :search OR restaurant.city ILIKE :search OR restaurant.cuisine ILIKE :search OR owner.fullName ILIKE :search OR owner.email ILIKE :search)',
        { search: `%${filters.search.trim()}%` },
      );
    }
    if (filters.approvalStatus) {
      query.andWhere('restaurant.approvalStatus = :approvalStatus', {
        approvalStatus: filters.approvalStatus,
      });
    }
    const [restaurants, total] = await query
      .orderBy('restaurant.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return {
      data: restaurants.map((restaurant) => ({
        id: restaurant.id,
        name: restaurant.name,
        cuisine: restaurant.cuisine,
        city: restaurant.city,
        isActive: restaurant.isActive,
        approvalStatus: restaurant.approvalStatus,
        ownerName: restaurant.owner.fullName,
        ownerEmail: restaurant.owner.email,
        imageUrl: restaurant.imageUrl,
        createdAt: restaurant.createdAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async setApproval(
    adminId: string,
    restaurantId: string,
    approvalStatus: RestaurantApproval,
  ) {
    const restaurant = await this.restaurantsRepository.findOneBy({
      id: restaurantId,
    });
    if (!restaurant) throw new NotFoundException('Restaurant not found');
    if (restaurant.approvalStatus === approvalStatus) {
      return {
        id: restaurant.id,
        name: restaurant.name,
        approvalStatus: restaurant.approvalStatus,
        isActive: restaurant.isActive,
      };
    }
    restaurant.approvalStatus = approvalStatus;
    if (approvalStatus === RestaurantApproval.REJECTED) {
      restaurant.isActive = false;
    }
    if (approvalStatus === RestaurantApproval.APPROVED) {
      restaurant.isActive = true;
    }
    const saved = await this.restaurantsRepository.save(restaurant);
    await this.auditService.record({
      userId: adminId,
      action: 'restaurant.approval',
      entityType: 'restaurant',
      entityId: saved.id,
      details: { approvalStatus },
    });
    return {
      id: saved.id,
      name: saved.name,
      approvalStatus: saved.approvalStatus,
      isActive: saved.isActive,
    };
  }
}

function formatDecimalAmount(value: string): string {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return '0.00';
  const [whole, fraction = ''] = value.split('.');
  return `${BigInt(whole)}.${fraction.padEnd(2, '0')}`;
}

async function countRelation<Entity extends ObjectLiteral>(
  manager: EntityManager,
  entity: EntityTarget<Entity>,
  alias: string,
  relation: string,
  userId: string,
): Promise<number> {
  return manager
    .getRepository(entity)
    .createQueryBuilder(alias)
    .innerJoin(`${alias}.${relation}`, 'relatedUser')
    .where('relatedUser.id = :userId', { userId })
    .getCount();
}

function isEmailUniqueViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }

  const driverError: unknown = error.driverError;
  return (
    typeof driverError === 'object' &&
    driverError !== null &&
    Reflect.get(driverError, 'code') === '23505' &&
    Reflect.get(driverError, 'constraint') === 'UQ_users_email'
  );
}
