import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { DataSource, EntityManager } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { User, UserRole } from '../users/entities/user.entity';
import { UserSessionRegistry } from '../users/user-session-registry.service';
import { AdminService } from './admin.service';

describe('AdminService user account management', () => {
  let target: User;
  const queryBuilder = {
    innerJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getCount: jest.fn(),
  };
  const accountRepository = {
    findOne: jest.fn(),
    save: jest.fn(async (user: User) => user),
    delete: jest.fn(),
    countBy: jest.fn(),
  };
  const manager = {
    query: jest.fn(),
    getRepository: jest.fn(),
  };
  const dataSource = {
    manager,
    transaction: jest.fn(async <T>(callback: (manager: EntityManager) => Promise<T>) =>
      callback(manager as unknown as EntityManager)),
  };
  const auditService = {
    record: jest.fn(),
    recordInTransaction: jest.fn(),
  };
  const userSessions = { disconnectUser: jest.fn() };
  const adminService = new AdminService(
    {} as never,
    {} as never,
    {} as never,
    auditService as unknown as AuditService,
    dataSource as unknown as DataSource,
    userSessions as unknown as UserSessionRegistry,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    target = Object.assign(new User(), {
      id: 'target-user-id',
      fullName: 'Sample User',
      email: 'sample@example.test',
      phone: null,
      role: UserRole.CUSTOMER,
      isActive: true,
      createdAt: new Date('2025-01-01T00:00:00.000Z'),
    });
    accountRepository.findOne.mockImplementation(async () => target);
    accountRepository.save.mockImplementation(async (user: User) => user);
    accountRepository.delete.mockResolvedValue({ affected: 1 });
    accountRepository.countBy.mockResolvedValue(2);
    manager.query.mockResolvedValue([]);
    queryBuilder.getCount.mockResolvedValue(0);
    manager.getRepository.mockImplementation((entity: unknown) =>
      entity === User
        ? accountRepository
        : { createQueryBuilder: jest.fn(() => queryBuilder) },
    );
    auditService.recordInTransaction.mockResolvedValue(undefined);
  });

  it('activates an account and records the status change transactionally', async () => {
    target.isActive = false;
    await expect(
      adminService.setUserStatus('admin-id', target.id, true),
    ).resolves.toMatchObject({
      message: 'Account activated successfully.',
      user: { id: target.id, isActive: true },
    });
    expect(accountRepository.save).toHaveBeenCalledWith(target);
    expect(auditService.recordInTransaction).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({ action: 'user.activate', entityId: target.id }),
    );
    expect(userSessions.disconnectUser).not.toHaveBeenCalled();
  });

  it('deactivates an account, audits the change, and disconnects its live sessions', async () => {
    await expect(
      adminService.setUserStatus('admin-id', target.id, false),
    ).resolves.toMatchObject({
      message: 'Account deactivated successfully.',
      user: { id: target.id, isActive: false },
    });
    expect(auditService.recordInTransaction).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({ action: 'user.deactivate', entityId: target.id }),
    );
    expect(userSessions.disconnectUser).toHaveBeenCalledWith(target.id);
  });

  it('does not save or create duplicate audit events for an unchanged status', async () => {
    await adminService.setUserStatus('admin-id', target.id, true);
    expect(accountRepository.save).not.toHaveBeenCalled();
    expect(auditService.recordInTransaction).not.toHaveBeenCalled();
  });

  it('rejects self-deactivation and self-deletion', async () => {
    target.id = 'admin-id';
    target.role = UserRole.ADMIN;
    await expect(
      adminService.setUserStatus('admin-id', target.id, false),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(adminService.deleteUser('admin-id', target.id)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(accountRepository.delete).not.toHaveBeenCalled();
  });

  it('protects the last active administrator from deactivation and demotion', async () => {
    target.role = UserRole.ADMIN;
    accountRepository.countBy.mockResolvedValue(1);
    await expect(
      adminService.setUserStatus('other-admin', target.id, false),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      adminService.updateUser('other-admin', target.id, { role: UserRole.CUSTOMER }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(accountRepository.save).not.toHaveBeenCalled();
  });

  it('protects the last active administrator from deletion', async () => {
    target.role = UserRole.ADMIN;
    accountRepository.countBy.mockResolvedValue(1);
    await expect(adminService.deleteUser('other-admin', target.id)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(accountRepository.delete).not.toHaveBeenCalled();
  });

  it('deletes an eligible account and preserves an audit event', async () => {
    target.isActive = false;
    await expect(adminService.deleteUser('admin-id', target.id)).resolves.toEqual({
      id: target.id,
      message: 'User deleted successfully.',
    });
    expect(manager.query).toHaveBeenCalledWith(
      'DELETE FROM "user_preferences" WHERE "user_id" = $1',
      [target.id],
    );
    expect(manager.query).toHaveBeenCalledWith(
      'DELETE FROM "recommendation_events" WHERE "user_id" = $1',
      [target.id],
    );
    expect(manager.query).toHaveBeenCalledWith(
      'DELETE FROM "notifications" WHERE "user_id" = $1',
      [target.id],
    );
    expect(auditService.recordInTransaction).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({ action: 'user.delete', entityId: target.id }),
    );
    expect(accountRepository.delete).toHaveBeenCalledWith(target.id);
    expect(userSessions.disconnectUser).toHaveBeenCalledWith(target.id);
  });

  it('rejects deletion when business records exist and rechecks them inside the transaction', async () => {
    queryBuilder.getCount.mockResolvedValueOnce(1);
    await expect(adminService.deleteUser('admin-id', target.id)).rejects.toThrow(
      'Cannot delete this account because it has associated restaurants. Deactivate the account instead.',
    );
    expect(accountRepository.delete).not.toHaveBeenCalled();
    expect(auditService.recordInTransaction).not.toHaveBeenCalled();
  });

  it('blocks rider deactivation when an active delivery assignment exists', async () => {
    target.role = UserRole.DELIVERY;
    queryBuilder.getCount.mockResolvedValueOnce(1);
    await expect(
      adminService.setUserStatus('admin-id', target.id, false),
    ).rejects.toThrow('active delivery assignments');
    expect(accountRepository.save).not.toHaveBeenCalled();
  });

  it('returns not found when status or deletion targets a missing account', async () => {
    accountRepository.findOne.mockResolvedValue(null);
    await expect(
      adminService.setUserStatus('admin-id', target.id, true),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(adminService.deleteUser('admin-id', target.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('propagates transactional audit failures before removing the user row', async () => {
    target.isActive = false;
    auditService.recordInTransaction.mockRejectedValue(new Error('audit unavailable'));
    await expect(adminService.deleteUser('admin-id', target.id)).rejects.toThrow(
      'audit unavailable',
    );
    expect(accountRepository.delete).not.toHaveBeenCalled();
    expect(userSessions.disconnectUser).not.toHaveBeenCalled();
  });
});