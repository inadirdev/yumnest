import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { AuditService } from '../audit/audit.service';
import { Order } from '../orders/entities/order.entity';
import { OrderStatus } from '../orders/order-status.enum';
import {
  Restaurant,
  RestaurantApproval,
} from '../restaurants/entities/restaurant.entity';
import { User, UserRole } from '../users/entities/user.entity';
import {
  CreateStaffUserAdminDto,
  UpdateUserAdminDto,
} from './dto/admin.dto';

const BCRYPT_ROUNDS = 12;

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
  ) {}

  async stats() {
    const users = await this.usersRepository
      .createQueryBuilder('user')
      .select('user.role', 'role')
      .addSelect('COUNT(user.id)', 'count')
      .groupBy('user.role')
      .getRawMany<{ role: UserRole; count: string }>();
    const orders = await this.ordersRepository
      .createQueryBuilder('order')
      .select('COUNT(order.id)', 'count')
      .addSelect(
        `COALESCE(SUM(CASE WHEN order.status <> :cancelled THEN order.total ELSE 0 END), 0)`,
        'revenue',
      )
      .setParameter('cancelled', OrderStatus.CANCELLED)
      .getRawOne<{ count: string; revenue: string }>();
    const pendingRestaurants = await this.restaurantsRepository.count({
      where: { approvalStatus: RestaurantApproval.PENDING },
    });
    return {
      users: users.map((row) => ({ role: row.role, count: Number(row.count) })),
      orders: Number(orders?.count ?? 0),
      revenue: Number(orders?.revenue ?? 0).toFixed(2),
      pendingRestaurants,
    };
  }

  async listUsers(page: number, limit: number) {
    const [users, total] = await this.usersRepository.findAndCount({
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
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
    };
  }

  async updateUser(adminId: string, userId: string, input: UpdateUserAdminDto) {
    if (input.role === undefined && input.isActive === undefined) {
      throw new BadRequestException('Choose a role or an active state.');
    }
    const user = await this.usersRepository.findOneBy({ id: userId });
    if (!user) throw new NotFoundException('User not found');
    if (user.id === adminId && input.isActive === false) {
      throw new BadRequestException('You cannot deactivate your own admin account.');
    }
    if (input.role) user.role = input.role;
    if (input.isActive !== undefined) user.isActive = input.isActive;
    const saved = await this.usersRepository.save(user);
    await this.auditService.record({
      userId: adminId,
      action: 'user.update',
      entityType: 'user',
      entityId: saved.id,
      details: { role: saved.role, isActive: saved.isActive },
    });
    return {
      id: saved.id,
      fullName: saved.fullName,
      email: saved.email,
      role: saved.role,
      isActive: saved.isActive,
    };
  }

  async listRestaurants(page: number, limit: number) {
    const [restaurants, total] = await this.restaurantsRepository.findAndCount({
      relations: { owner: true },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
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
