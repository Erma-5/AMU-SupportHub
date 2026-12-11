import { Injectable, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MaintenancePlanFrequency, MaintenanceTaskStatus } from '../common/enums';
import { Logger } from '@nestjs/common';

export interface CreateMaintenancePlanDto {
  assetId: string;
  title: string;
  description?: string;
  frequency: MaintenancePlanFrequency;
  customIntervalDays?: number;
  responsibleTeam?: string;
  assignedToId?: string;
  checklist?: { item: string; required: boolean }[];
}

export interface CreateMaintenanceTaskDto {
  planId?: string;
  assetId?: string;
  title: string;
  description?: string;
  dueAt: string; // ISO date string
  assignedToId?: string;
}

@Injectable()
export class MaintenanceService {
  private readonly logger = new Logger(MaintenanceService.name);

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async createPlan(dto: CreateMaintenancePlanDto) {
    const nextDue = this.calculateNextDue(new Date(), dto.frequency, dto.customIntervalDays);
    const plan = await this.prisma.maintenancePlan.create({
      data: {
        assetId: dto.assetId,
        title: dto.title,
        description: dto.description,
        frequency: dto.frequency,
        customIntervalDays: dto.customIntervalDays,
        responsibleTeam: dto.responsibleTeam,
        checklist: dto.checklist ? JSON.stringify(dto.checklist) : undefined,
        nextDueAt: nextDue,
      },
    });

    // Auto-generate first task
    await this.prisma.maintenanceTask.create({
      data: {
        planId: plan.id,
        assetId: dto.assetId,
        title: dto.title,
        description: dto.description,
        dueAt: nextDue,
        status: MaintenanceTaskStatus.SCHEDULED,
        assignedToId: dto.assignedToId ?? null,
      },
    });

    return plan;
  }

  async createTask(dto: CreateMaintenanceTaskDto) {
    return this.prisma.maintenanceTask.create({
      data: {
        planId: dto.planId ?? null,
        assetId: dto.assetId ?? null,
        title: dto.title,
        description: dto.description ?? null,
        dueAt: new Date(dto.dueAt),
        status: MaintenanceTaskStatus.SCHEDULED,
        assignedToId: dto.assignedToId ?? null,
      },
    });
  }

  findAllPlans(assetId?: string) {
    return this.prisma.maintenancePlan.findMany({
      where: { isActive: true, ...(assetId && { assetId }) },
      include: {
        asset: { select: { id: true, name: true, assetTag: true, location: true } },
        _count: { select: { tasks: true } },
      },
    });
  }

  async findOnePlan(id: string) {
    const plan = await this.prisma.maintenancePlan.findUnique({
      where: { id },
      include: { tasks: { orderBy: { dueAt: 'desc' }, take: 20 } },
    });
    if (!plan) throw new NotFoundException('Maintenance plan not found');
    return plan;
  }

  findTasks(filters: { status?: MaintenanceTaskStatus; assignedToId?: string }) {
    return this.prisma.maintenanceTask.findMany({
      where: {
        ...(filters.status && { status: filters.status }),
        ...(filters.assignedToId && { assignedToId: filters.assignedToId }),
      },
      include: {
        plan: { select: { title: true, assetId: true } },
        assignedTo: { select: { id: true, fullName: true } },
      },
      orderBy: { dueAt: 'asc' },
    });
  }

  async completeTask(
    taskId: string,
    technicianId: string,
    checklistResults: Record<string, boolean>,
    notes: string,
  ) {
    const task = await this.prisma.maintenanceTask.findUnique({
      where: { id: taskId },
      include: { plan: true },
    });
    if (!task) throw new NotFoundException('Task not found');

    await this.prisma.maintenanceTask.update({
      where: { id: taskId },
      data: {
        status: MaintenanceTaskStatus.COMPLETED,
        completedAt: new Date(),
        checklistResults: typeof checklistResults === 'string'
          ? checklistResults
          : JSON.stringify(checklistResults),
      },
    });

    // Record in asset maintenance history
    if (task.assetId) {
      await this.prisma.assetMaintenanceHistory.create({
        data: {
          assetId: task.assetId,
          description: `${task.title}: ${notes}`,
          performedBy: technicianId,
          performedAt: new Date(),
        },
      });
    }

    // Schedule next task from plan
    if (task.planId && task.plan) {
      const nextDue = this.calculateNextDue(
        new Date(),
        task.plan.frequency as MaintenancePlanFrequency,
        task.plan.customIntervalDays ?? undefined,
      );
      await this.prisma.maintenanceTask.create({
        data: {
          planId: task.planId,
          assetId: task.assetId,
          title: task.title,
          description: task.description,
          dueAt: nextDue,
          status: MaintenanceTaskStatus.SCHEDULED,
          assignedToId: task.assignedToId,
        },
      });

      await this.prisma.maintenancePlan.update({
        where: { id: task.planId },
        data: { nextDueAt: nextDue },
      });
    }

    return { message: 'Task completed and next task scheduled' };
  }

  /**
   * Daily cron: mark overdue tasks and send notifications.
   * Runs at 06:00 every morning.
   * Idempotent — will not create duplicate task entries.
   */
  @Cron('0 6 * * *')
  async checkOverdueTasks() {
    this.logger.log('Running overdue task check...');
    const now = new Date();

    const overdue = await this.prisma.maintenanceTask.findMany({
      where: {
        status: MaintenanceTaskStatus.SCHEDULED,
        dueAt: { lt: now },
      },
      include: { assignedTo: true },
    });

    for (const task of overdue) {
      await this.prisma.maintenanceTask.update({
        where: { id: task.id },
        data: { status: MaintenanceTaskStatus.OVERDUE },
      });

      if (task.assignedToId) {
        await this.notifications.create(task.assignedToId, {
          title: 'Overdue maintenance task',
          body: `Task "${task.title}" was due on ${task.dueAt.toDateString()} and is now overdue.`,
          link: `/maintenance/tasks/${task.id}`,
        });
      }
    }

    this.logger.log(`Marked ${overdue.length} tasks as overdue`);
  }

  // ─── Private ──────────────────────────────────────────────────────────────

  private calculateNextDue(from: Date, frequency: MaintenancePlanFrequency, customDays?: number): Date {
    const next = new Date(from);
    switch (frequency) {
      case 'DAILY':      next.setDate(next.getDate() + 1); break;
      case 'WEEKLY':     next.setDate(next.getDate() + 7); break;
      case 'MONTHLY':    next.setMonth(next.getMonth() + 1); break;
      case 'QUARTERLY':  next.setMonth(next.getMonth() + 3); break;
      case 'BIANNUAL':   next.setMonth(next.getMonth() + 6); break;
      case 'ANNUAL':     next.setFullYear(next.getFullYear() + 1); break;
      case 'CUSTOM':     next.setDate(next.getDate() + (customDays ?? 30)); break;
    }
    return next;
  }
}
