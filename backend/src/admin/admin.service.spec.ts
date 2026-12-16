import { BadRequestException, ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import type { DataSource, EntityManager, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { Order } from '../orders/entities/order.entity';
import {
  Restaurant,
  RestaurantApproval,
} from '../restaurants/entities/restaurant.entity';
import { User, UserRole } from '../users/entities/user.entity';
import { UserSessionRegistry } from '../users/user-session-registry.service';
import { AdminService } from './admin.service';
import { CreateStaffUserAdminDto } from './dto/admin.dto';

describe('AdminService staff account creation', () => {
  const usersRepository = {
    findOneBy: jest.fn(),
    create: jest.fn((input: Partial<User>) => Object.assign(new User(), input)),
    save: jest.fn(async (user: User) => Object.assign(user, { id: 'staff-id' })),
  };
  const restaurantsRepository = {
    findOneBy: jest.fn(),
    save: jest.fn(async (restaurant: Restaurant) => restaurant),
  };
  const auditService = { record: jest.fn(), recordInTransaction: jest.fn() };
  const transactionUsersRepository = {
    findOne: jest.fn(),
    save: jest.fn(async (user: User) => user),
    delete: jest.fn(),
    countBy: jest.fn(),
  };
  const manager = {
    query: jest.fn(),
    getRepository: jest.fn(() => transactionUsersRepository),
  };
  const dataSource = {
    manager,
    transaction: jest.fn(async (callback: (manager: EntityManager) => Promise<unknown>) =>
      callback(manager as unknown as EntityManager)),
  };
  const userSessions = { disconnectUser: jest.fn() };
  let adminService: AdminService;

  beforeEach(() => {
    jest.clearAllMocks();
    adminService = new AdminService(
      usersRepository as unknown as Repository<User>,
      restaurantsRepository as unknown as Repository<Restaurant>,
      {} as Repository<Order>,
      auditService as unknown as AuditService,
      dataSource as unknown as DataSource,
      userSessions as unknown as UserSessionRegistry,
    );
  });

  it('creates a hashed staff account and records the action', async () => {
    usersRepository.findOneBy.mockResolvedValue(null);
    const input: CreateStaffUserAdminDto = {
      fullName: '  Riley Rider  ',
      email: '  RIDER@example.com ',
      password: 'a-strong-password',
      phone: ' +15551234567 ',
      role: UserRole.DELIVERY,
    };

    const created = await adminService.createStaffUser('admin-id', input);
    const savedUser = usersRepository.save.mock.calls[0][0] as User;

    expect(created).toEqual({
      id: 'staff-id',
      fullName: 'Riley Rider',
      email: 'rider@example.com',
      phone: '+15551234567',
      role: UserRole.DELIVERY,
      isActive: true,
    });
    await expect(bcrypt.compare(input.password, savedUser.password)).resolves.toBe(
      true,
    );
    expect(auditService.record).toHaveBeenCalledWith({
      userId: 'admin-id',
      action: 'user.create',
      entityType: 'user',
      entityId: 'staff-id',
      details: { email: 'rider@example.com', role: UserRole.DELIVERY },
    });
  });

  it('rejects an email that is already in use', async () => {
    usersRepository.findOneBy.mockResolvedValue(new User());

    await expect(
      adminService.createStaffUser('admin-id', {
        fullName: 'Riley Rider',
        email: 'rider@example.com',
        password: 'a-strong-password',
        role: UserRole.DELIVERY,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(usersRepository.save).not.toHaveBeenCalled();
  });

  it('does not save or audit an unchanged restaurant approval', async () => {
    restaurantsRepository.findOneBy.mockResolvedValue(
      Object.assign(new Restaurant(), {
        id: 'restaurant-id',
        name: 'Yumnest Garden',
        approvalStatus: RestaurantApproval.APPROVED,
        isActive: true,
      }),
    );

    await expect(
      adminService.setApproval(
        'admin-id',
        'restaurant-id',
        RestaurantApproval.APPROVED,
      ),
    ).resolves.toEqual({
      id: 'restaurant-id',
      name: 'Yumnest Garden',
      approvalStatus: RestaurantApproval.APPROVED,
      isActive: true,
    });

    expect(restaurantsRepository.save).not.toHaveBeenCalled();
    expect(auditService.record).not.toHaveBeenCalled();
  });

  it('prevents an administrator from demoting their own account', async () => {
    transactionUsersRepository.findOne.mockResolvedValue(
      Object.assign(new User(), {
        id: 'admin-id',
        role: UserRole.ADMIN,
        isActive: true,
      }),
    );

    await expect(
      adminService.updateUser('admin-id', 'admin-id', { role: UserRole.CUSTOMER }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(usersRepository.save).not.toHaveBeenCalled();
  });
});