import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { Priority } from '../common/enums';

@Injectable()
export class SlaService {
  private readonly logger = new Logger(SlaService.name);

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  /**
   * When a request is assigned, record the SLA response deadline.
   */
  async recordAssignment(requestId: string) {
    const request = await this.prisma.supportRequest.findUnique({
      where: { id: requestId },
      include: { category: { include: { slaPolicy: true } } },
    });
    if (!request?.category.slaPolicy) return;

    const policy = request.category.slaPolicy;
    const responseTarget = new Date();
    responseTarget.setMinutes(responseTarget.getMinutes() + policy.responseTargetMinutes);

    const resolutionTarget = new Date();
    resolutionTarget.setMinutes(resolutionTarget.getMinutes() + policy.resolutionTargetMinutes);

    await this.prisma.slaEvent.createMany({
      data: [
        { requestId, policyId: policy.id, eventType: 'RESPONSE_DUE', targetAt: responseTarget },
        { requestId, policyId: policy.id, eventType: 'RESOLUTION_DUE', targetAt: resolutionTarget },
      ],
    });
  }

  /**
   * Cron: runs every 15 minutes to detect breaching SLA events.
   * Idempotent — only marks events that have not already been flagged.
   */
  @Cron('*/15 * * * *')
  async checkSlaBreaches() {
    const now = new Date();

    const breaching = await this.prisma.slaEvent.findMany({
      where: {
        isBreached: false,
        targetAt: { lt: now },
        eventType: { in: ['RESPONSE_DUE', 'RESOLUTION_DUE'] },
        request: { status: { notIn: ['CLOSED', 'RESOLVED'] } },
      },
      include: {
        request: {
          select: { id: true, requestNumber: true, assignedToId: true, reporterId: true },
        },
      },
      take: 100,
    });

    for (const event of breaching) {
      await this.prisma.slaEvent.update({
        where: { id: event.id },
        data: { isBreached: true },
      });

      await this.prisma.slaEvent.create({
        data: {
          requestId: event.requestId,
          policyId: event.policyId,
          eventType: 'BREACHED',
          isBreached: true,
        },
      });

      // Notify assigned technician and supervisor
      if (event.request.assignedToId) {
        await this.notifications.create(event.request.assignedToId, {
          title: `SLA breach: ${event.eventType}`,
          body: `Request ${event.request.requestNumber} has breached its ${event.eventType.replace('_', ' ').toLowerCase()} target.`,
          link: `/requests/${event.requestId}`,
        });
      }
    }

    if (breaching.length > 0) {
      this.logger.warn(`SLA: flagged ${breaching.length} breaches`);
    }
  }

  async getSlaStats(from?: Date, to?: Date) {
    const where = {
      ...(from || to
        ? { createdAt: { ...(from && { gte: from }), ...(to && { lte: to }) } }
        : {}),
    };

    const [total, breached, resolved, avgResolution] = await Promise.all([
      this.prisma.supportRequest.count({ where }),
      this.prisma.slaEvent.count({ where: { isBreached: true } }),
      this.prisma.supportRequest.count({ where: { ...where, status: 'RESOLVED' } }),
      this.prisma.supportRequest.count({ where: { ...where, resolvedAt: { not: null } } }),
    ]);

    return { total, breached, resolved, slaCompliance: total > 0 ? ((total - breached) / total * 100).toFixed(1) + '%' : 'N/A' };
  }
}
