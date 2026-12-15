import { ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import type { Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { Order } from '../orders/entities/order.entity';
import { Restaurant } from '../restaurants/entities/restaurant.entity';
import { User, UserRole } from '../users/entities/user.entity';
import { AdminService } from './admin.service';
import { CreateStaffUserAdminDto } from './dto/admin.dto';

describe('AdminService staff account creation', () => {
  const usersRepository = {
    findOneBy: jest.fn(),
    create: jest.fn((input: Partial<User>) => Object.assign(new User(), input)),
    save: jest.fn(async (user: User) => Object.assign(user, { id: 'staff-id' })),
  };
  const auditService = { record: jest.fn() };
  let adminService: AdminService;

  beforeEach(() => {
    jest.clearAllMocks();
    adminService = new AdminService(
      usersRepository as unknown as Repository<User>,
      {} as Repository<Restaurant>,
      {} as Repository<Order>,
      auditService as unknown as AuditService,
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
});