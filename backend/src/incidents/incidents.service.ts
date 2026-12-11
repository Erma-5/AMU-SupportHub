import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction, IncidentSeverity, IncidentStatus } from '../common/enums';

export interface CreateIncidentDto {
  title: string;
  description: string;
  severity: IncidentSeverity;
  affectedLocations: string[];
  assignedToId?: string;
}

@Injectable()
export class IncidentsService {
  private incidentCounter = 0;

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private audit: AuditService,
  ) {}

  async create(creatorId: string, dto: CreateIncidentDto) {
    const count = await this.prisma.incident.count();
    const year = new Date().getFullYear();
    const incidentNumber = `INC-${year}-${String(count + 1).padStart(5, '0')}-${Date.now().toString(36).slice(-4)}`;

    const incident = await this.prisma.incident.create({
      data: {
        incidentNumber,
        title: dto.title,
        description: dto.description,
        severity: dto.severity,
        affectedLocations: Array.isArray(dto.affectedLocations) ? dto.affectedLocations.join(';') : dto.affectedLocations,
        createdById: creatorId,
        assignedToId: dto.assignedToId ?? null,
      },
    });

    await this.audit.log({
      actorId: creatorId,
      action: AuditAction.INCIDENT_CREATED,
      entityType: 'Incident',
      entityId: incident.id,
      outcome: 'SUCCESS',
    });

    return incident;
  }

  findAll(filters: { status?: IncidentStatus; severity?: IncidentSeverity }) {
    return this.prisma.incident.findMany({
      where: {
        ...(filters.status && { status: filters.status }),
        ...(filters.severity && { severity: filters.severity }),
      },
      include: {
        createdBy: { select: { id: true, fullName: true } },
        assignedTo: { select: { id: true, fullName: true } },
        _count: { select: { requestLinks: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const incident = await this.prisma.incident.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, fullName: true } },
        assignedTo: { select: { id: true, fullName: true } },
        requestLinks: {
          include: {
            request: {
              select: { id: true, requestNumber: true, title: true, status: true, reporterId: true },
            },
          },
        },
        statusUpdates: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!incident) throw new NotFoundException('Incident not found');
    return incident;
  }

  async updateStatus(id: string, actorId: string, status: IncidentStatus, resolutionSummary?: string) {
    const incident = await this.findOne(id);
    const now = new Date();

    await this.prisma.incident.update({
      where: { id },
      data: {
        status,
        ...(status === IncidentStatus.RESOLVED && { restoredAt: now }),
        ...(status === IncidentStatus.CLOSED && { closedAt: now }),
        ...(resolutionSummary && { resolutionSummary }),
      },
    });

    return this.findOne(id);
  }

  async linkRequest(incidentId: string, requestId: string, actorId: string) {
    await this.findOne(incidentId);

    const link = await this.prisma.incidentRequestLink.upsert({
      where: { incidentId_requestId: { incidentId, requestId } },
      create: { incidentId, requestId, linkedBy: actorId },
      update: {},
    });

    // Notify the reporter of the linked request
    const request = await this.prisma.supportRequest.findUnique({
      where: { id: requestId },
      select: { reporterId: true, requestNumber: true },
    });
    if (request) {
      await this.notifications.create(request.reporterId, {
        title: 'Your request is linked to an incident',
        body: `Request ${request.requestNumber} is now linked to an active incident.`,
        link: `/requests/${requestId}`,
      });
    }

    await this.audit.log({
      actorId,
      action: AuditAction.INCIDENT_LINKED,
      entityType: 'Incident',
      entityId: incidentId,
      outcome: 'SUCCESS',
    });

    return link;
  }

  async addStatusUpdate(incidentId: string, content: string, publishToUsers: boolean, authorId: string) {
    await this.findOne(incidentId);

    const update = await this.prisma.incidentUpdate.create({
      data: { incidentId, content, publishedToUsers: publishToUsers, authorId },
    });

    // If published, notify affected request reporters
    if (publishToUsers) {
      const links = await this.prisma.incidentRequestLink.findMany({
        where: { incidentId },
        include: { request: { select: { reporterId: true } } },
      });
      const reporterIds = [...new Set(links.map((l) => l.request.reporterId))];
      await Promise.all(
        reporterIds.map((uid) =>
          this.notifications.create(uid, {
            title: 'Incident status update',
            body: content.substring(0, 100),
            link: `/incidents/${incidentId}`,
          }),
        ),
      );
    }

    return update;
  }
}
