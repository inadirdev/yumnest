import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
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

  async list(page: number, limit: number) {
    const [rows, total] = await this.auditLogsRepository.findAndCount({
      relations: { user: true },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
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
