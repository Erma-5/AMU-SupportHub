import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditAction } from '../common/enums';

interface AuditLogInput {
  actorId?: string;
  action: AuditAction;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  outcome: 'SUCCESS' | 'FAILURE';
}

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async log(input: AuditLogInput): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        // Strip any values that could contain sensitive personal data before logging
        metadata: input.metadata ? JSON.stringify(this.sanitizeMetadata(input.metadata)) : undefined,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        outcome: input.outcome,
      },
    });
  }

  async findAll(filters: { actorId?: string; action?: AuditAction; from?: Date; to?: Date }) {
    return this.prisma.auditLog.findMany({
      where: {
        ...(filters.actorId && { actorId: filters.actorId }),
        ...(filters.action && { action: filters.action }),
        ...(filters.from || filters.to
          ? { createdAt: { ...(filters.from && { gte: filters.from }), ...(filters.to && { lte: filters.to }) } }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
  }

  /** Remove keys that commonly hold personal data to keep logs lean. */
  private sanitizeMetadata(data: Record<string, unknown>): Record<string, unknown> {
    const sensitiveKeys = ['password', 'passwordHash', 'refreshToken', 'idImage', 'ocrResult'];
    return Object.fromEntries(
      Object.entries(data).filter(([key]) => !sensitiveKeys.includes(key)),
    );
  }
}
