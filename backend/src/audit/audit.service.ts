import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { AuditLog } from './entities/audit-log.entity';

export interface AuditEntry {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown> | null;
}

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly auditLogsRepository: Repository<AuditLog>,
  ) {}

  async record(entry: AuditEntry): Promise<void> {
    try {
      await this.auditLogsRepository.save(
        this.auditLogsRepository.create({
          user: entry.userId ? { id: entry.userId } : null,
          action: entry.action.slice(0, 120),
          entityType: entry.entityType.slice(0, 120),
          entityId: entry.entityId.slice(0, 64),
          details: entry.details ?? null,
        }),
      );
    } catch {
      // An audit write must not undo the action that was already saved.
    }
  }

  async recordInTransaction(
    manager: EntityManager,
    entry: AuditEntry,
  ): Promise<void> {
    const repository = manager.getRepository(AuditLog);
    await repository.save(
      repository.create({
        user: entry.userId ? { id: entry.userId } : null,
        action: entry.action.slice(0, 120),
        entityType: entry.entityType.slice(0, 120),
        entityId: entry.entityId.slice(0, 64),
        details: entry.details ?? null,
      }),
    );
  }

  async list(
    page: number,
    limit: number,
    filters: {
      search?: string;
      action?: string;
      entityType?: string;
      from?: string;
      to?: string;
    } = {},
  ) {
    const query = this.auditLogsRepository
      .createQueryBuilder('log')
      .leftJoinAndSelect('log.user', 'user');
    if (filters.search?.trim()) {
      query.andWhere(
        '(log.action ILIKE :search OR log.entityType ILIKE :search OR log.entityId ILIKE :search OR user.fullName ILIKE :search OR user.email ILIKE :search)',
        { search: `%${filters.search.trim()}%` },
      );
    }
    if (filters.action) {
      query.andWhere('log.action = :action', { action: filters.action });
    }
    if (filters.entityType) {
      query.andWhere('log.entityType = :entityType', {
        entityType: filters.entityType,
      });
    }
    if (filters.from) {
      query.andWhere('log.createdAt >= :from', {
        from: new Date(filters.from),
      });
    }
    if (filters.to) {
      query.andWhere('log.createdAt <= :to', { to: new Date(filters.to) });
    }
    const [rows, total] = await query
      .orderBy('log.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return {
      data: rows.map((row) => ({
        id: row.id,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        details: row.details,
        createdAt: row.createdAt,
        user: row.user
          ? { id: row.user.id, fullName: row.user.fullName, email: row.user.email }
          : null,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
