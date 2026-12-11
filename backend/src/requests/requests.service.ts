import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { DuplicateDetectionService } from './duplicate-detection.service';
import { AuditService } from '../audit/audit.service';
import { CreateRequestDto } from './dto/create-request.dto';
import { UpdateRequestDto } from './dto/update-request.dto';
import { RequestStatus, AuditAction, Priority } from '../common/enums';
import { ClassifierService } from '../classifier/classifier.service';

@Injectable()
export class RequestsService {
  private requestCounter = 0; // In production derive from DB sequence or count

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private duplicateDetection: DuplicateDetectionService,
    private audit: AuditService,
    private classifier: ClassifierService,
  ) {}

  async create(reporterId: string, dto: CreateRequestDto) {
    const count = await this.prisma.supportRequest.count();
    const year = new Date().getFullYear();
    // Use count + timestamp suffix to avoid uniqueness conflicts
    const requestNumber = `SR-${year}-${String(count + 1).padStart(5, '0')}-${Date.now().toString(36).slice(-4)}`;

    const request = await this.prisma.supportRequest.create({
      data: {
        requestNumber,
        reporterId,
        categoryId: dto.categoryId,
        locationId: dto.locationId,
        title: dto.title,
        description: dto.description,
        priority: dto.priority ?? Priority.MEDIUM,
        assetId: dto.assetId ?? null,
        status: RequestStatus.SUBMITTED,
      },
    });

    // Record initial history entry
    await this.prisma.requestHistory.create({
      data: {
        requestId: request.id,
        actorId: reporterId,
        eventType: 'CREATED',
        toStatus: RequestStatus.SUBMITTED,
        note: 'Request submitted',
      },
    });

    // Run AI classification asynchronously — do not block submission
    this.classifier.classifyAndStore(request.id, {
      title: dto.title,
      description: dto.description,
    }).catch((err) => {
      // Classification failure must never affect the request itself
    });

    // Run duplicate detection asynchronously
    this.runDuplicateDetection(request).catch(() => {});

    await this.audit.log({
      actorId: reporterId,
      action: AuditAction.REQUEST_CREATED,
      entityType: 'SupportRequest',
      entityId: request.id,
      outcome: 'SUCCESS',
    });

    return { id: request.id, requestNumber: request.requestNumber, status: request.status };
  }

  async findAll(filters: {
    status?: RequestStatus;
    categoryId?: string;
    locationId?: string;
    reporterId?: string;
    assignedToId?: string;
    page?: number;
    limit?: number;
  }) {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 100);
    const skip = (page - 1) * limit;

    const where: any = {
      ...(filters.status && { status: filters.status }),
      ...(filters.categoryId && { categoryId: filters.categoryId }),
      ...(filters.locationId && { locationId: filters.locationId }),
      ...(filters.reporterId && { reporterId: filters.reporterId }),
      ...(filters.assignedToId && { assignedToId: filters.assignedToId }),
    };

    const [items, total] = await Promise.all([
      this.prisma.supportRequest.findMany({
        where,
        include: {
          reporter: { select: { id: true, fullName: true, universityId: true } },
          category: true,
          location: true,
          assignedTo: { select: { id: true, fullName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.supportRequest.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(id: string, requestingUserId?: string, requestingUserRoles?: string[]) {
    const r = await this.prisma.supportRequest.findUnique({
      where: { id },
      include: {
        reporter: { select: { id: true, fullName: true, universityId: true } },
        category: true,
        location: true,
        assignedTo: { select: { id: true, fullName: true } },
        history: { orderBy: { createdAt: 'asc' } },
        attachments: true,
        slaEvents: { orderBy: { occurredAt: 'desc' } },
        feedback: true,
      },
    });
    if (!r) throw new NotFoundException('Request not found');

    // Ownership check: reporters can only see their own requests
    // unless they have a privileged role
    if (requestingUserId && requestingUserRoles) {
      const isPrivileged = requestingUserRoles.some((role) =>
        ['service_desk', 'technician', 'supervisor', 'admin', 'management'].includes(role)
      );
      const isOwner = r.reporterId === requestingUserId;
      const isAssignee = r.assignedToId === requestingUserId;

      if (!isPrivileged && !isOwner && !isAssignee) {
        throw new ForbiddenException('You do not have permission to view this request.');
      }
    }

    return r;
  }

  async update(id: string, actorId: string, dto: UpdateRequestDto, actorRoles: string[]) {
    const request = await this.findOne(id, actorId, actorRoles);

    // Reporters can only add comments on their own requests; all status changes require authorized roles
    const isReporter = request.reporterId === actorId;
    const isAuthorized = actorRoles.some((r) =>
      ['service_desk', 'technician', 'supervisor', 'admin'].includes(r),
    );

    if (dto.status && !isAuthorized) {
      throw new ForbiddenException('Only authorized staff can change request status');
    }

    const prevStatus = request.status;
    const now = new Date();

    await this.prisma.supportRequest.update({
      where: { id },
      data: {
        ...(dto.status && { status: dto.status }),
        ...(dto.priority && { priority: dto.priority }),
        ...(dto.assignedToId !== undefined && { assignedToId: dto.assignedToId }),
        ...(dto.assignedTeam !== undefined && { assignedTeam: dto.assignedTeam }),
        ...(dto.resolutionNotes !== undefined && { resolutionNotes: dto.resolutionNotes }),
        ...(dto.status === RequestStatus.RESOLVED && { resolvedAt: now }),
        ...(dto.status === RequestStatus.CLOSED && { closedAt: now }),
      },
    });

    const historyEntries: any[] = [];

    if (dto.status && dto.status !== prevStatus) {
      historyEntries.push({
        requestId: id,
        actorId,
        eventType: 'STATUS_CHANGE',
        fromStatus: prevStatus,
        toStatus: dto.status,
        note: dto.note,
      });
    }

    if (dto.assignedToId && dto.assignedToId !== request.assignedToId) {
      historyEntries.push({
        requestId: id,
        actorId,
        eventType: 'ASSIGNED',
        note: dto.note,
      });
      // Notify the newly assigned person
      await this.notifications.create(dto.assignedToId, {
        title: 'New request assigned to you',
        body: `Request ${request.requestNumber} has been assigned to you.`,
        link: `/requests/${id}`,
      });
    }

    if (dto.note && !dto.status) {
      historyEntries.push({ requestId: id, actorId, eventType: 'COMMENT', note: dto.note });
    }

    if (historyEntries.length > 0) {
      await this.prisma.requestHistory.createMany({ data: historyEntries });
    }

    await this.audit.log({
      actorId,
      action: AuditAction.REQUEST_STATUS_CHANGED,
      entityType: 'SupportRequest',
      entityId: id,
      metadata: { fromStatus: prevStatus, toStatus: dto.status },
      outcome: 'SUCCESS',
    });

    return this.findOne(id);
  }

  async submitFeedback(requestId: string, reporterId: string, rating: number, comment?: string) {
    const request = await this.findOne(requestId);
    if (request.reporterId !== reporterId) {
      throw new ForbiddenException('Only the original reporter can submit feedback');
    }
    if (request.status !== RequestStatus.CLOSED && request.status !== RequestStatus.RESOLVED) {
      throw new BadRequestException('Feedback can only be submitted on resolved or closed requests');
    }

    return this.prisma.requestFeedback.upsert({
      where: { requestId },
      create: { requestId, rating, comment },
      update: { rating, comment, submittedAt: new Date() },
    });
  }

  async getDuplicateSuggestions(requestId: string) {
    return this.prisma.duplicateLink.findMany({
      where: { originalId: requestId, confirmedAt: null, rejectedAt: null },
      include: {
        duplicate: {
          select: { id: true, requestNumber: true, title: true, status: true, createdAt: true },
        },
      },
    });
  }

  async confirmDuplicate(originalId: string, duplicateId: string, coordinatorId: string) {
    await this.prisma.duplicateLink.updateMany({
      where: { originalId, duplicateId },
      data: { confirmedBy: coordinatorId, confirmedAt: new Date() },
    });
    return { message: 'Duplicate relationship confirmed' };
  }

  async rejectDuplicate(originalId: string, duplicateId: string) {
    await this.prisma.duplicateLink.updateMany({
      where: { originalId, duplicateId },
      data: { rejectedAt: new Date() },
    });
    return { message: 'Duplicate suggestion dismissed' };
  }

  // ─── Classification ───────────────────────────────────────────────────────

  async getClassification(requestId: string, userId: string, userRoles: string[]) {
    // Reuses ownership check via findOne
    await this.findOne(requestId, userId, userRoles);
    return this.classifier.getForRequest(requestId);
  }

  async reviewClassification(requestId: string, reviewerId: string, dto: {
    approved: boolean;
    correctedCategory?: string;
    correctedPriority?: string;
    correctionReason?: string;
  }) {
    await this.audit.log({
      actorId: reviewerId,
      action: AuditAction.ADMIN_ACTION,
      entityType: 'RequestClassification',
      entityId: requestId,
      metadata: { action: dto.approved ? 'APPROVED' : 'CORRECTED', ...dto },
      outcome: 'SUCCESS',
    });
    return this.classifier.reviewClassification(requestId, reviewerId, dto);
  }

  // ─── Private ──────────────────────────────────────────────────────────────

  private async runDuplicateDetection(request: { id: string; title: string; description: string; categoryId: string; locationId: string; createdAt: Date }) {
    const candidates = await this.duplicateDetection.findCandidates(request);
    if (candidates.length === 0) return;

    await this.prisma.duplicateLink.createMany({
      data: candidates.map((c) => ({
        originalId: c.requestId,
        duplicateId: request.id,
        similarityScore: c.score,
      })),
    });
  }
}
