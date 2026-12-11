import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private prisma: PrismaService) {}

  async getOverviewDashboard(from?: Date, to?: Date) {
    const dateFilter = from || to
      ? { createdAt: { ...(from && { gte: from }), ...(to && { lte: to }) } }
      : {};

    const [
      totalRequests,
      byStatus,
      byCategory,
      byLocation,
      openCount,
      overdueCount,
      resolvedCount,
      reopenedCount,
      incidentCount,
      overdueMaintenanceTasks,
    ] = await Promise.all([
      this.prisma.supportRequest.count({ where: dateFilter }),

      this.prisma.supportRequest.groupBy({
        by: ['status'],
        where: dateFilter,
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
      }),

      this.prisma.supportRequest.groupBy({
        by: ['categoryId'],
        where: dateFilter,
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10,
      }),

      this.prisma.supportRequest.groupBy({
        by: ['locationId'],
        where: dateFilter,
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10,
      }),

      this.prisma.supportRequest.count({
        where: { ...dateFilter, status: { notIn: ['CLOSED', 'RESOLVED'] } },
      }),

      this.prisma.slaEvent.count({ where: { isBreached: true } }),

      this.prisma.supportRequest.count({ where: { ...dateFilter, status: 'RESOLVED' } }),

      this.prisma.supportRequest.count({ where: { ...dateFilter, status: 'REOPENED' } }),

      this.prisma.incident.count({ where: dateFilter }),

      this.prisma.maintenanceTask.count({ where: { status: 'OVERDUE' } }),
    ]);

    // Enrich byCategory with category names
    const enrichedByCategory = await Promise.all(
      byCategory.map(async (bc: any) => {
        const cat = bc.categoryId
          ? await this.prisma.category.findUnique({ where: { id: bc.categoryId }, select: { name: true } })
          : null;
        return { ...bc, name: cat?.name ?? 'Unknown' };
      })
    );

    return {
      summary: {
        totalRequests, openCount, overdueCount, resolvedCount, reopenedCount,
        incidentCount, overdueMaintenanceTasks,
        inProgressCount: byStatus.find((s: any) => s.status === 'IN_PROGRESS')?._count?.id ?? 0,
      },
      byStatus,
      byCategory: enrichedByCategory,
      byLocation,
    };
  }

  async getRequestTrend(days = 30) {
    const from = new Date();
    from.setDate(from.getDate() - days);

    // SQLite-compatible: fetch requests and group by day in JS
    const requests = await this.prisma.supportRequest.findMany({
      where: { createdAt: { gte: from } },
      select: { createdAt: true },
      orderBy: { createdAt: 'asc' },
    });

    const grouped: Record<string, number> = {};
    for (const r of requests) {
      const day = r.createdAt.toISOString().split('T')[0];
      grouped[day] = (grouped[day] ?? 0) + 1;
    }

    return Object.entries(grouped).map(([date, count]) => ({ date, count }));
  }

  async getRecurringFaults(minCount = 3) {
    // Assets and locations with repeated faults
    const byAsset = await this.prisma.supportRequest.groupBy({
      by: ['assetId'],
      where: { assetId: { not: null } },
      _count: { id: true },
      having: { id: { _count: { gte: minCount } } },
      orderBy: { _count: { id: 'desc' } },
      take: 20,
    });

    const byLocation = await this.prisma.supportRequest.groupBy({
      by: ['locationId'],
      _count: { id: true },
      having: { id: { _count: { gte: minCount } } },
      orderBy: { _count: { id: 'desc' } },
      take: 20,
    });

    return { byAsset, byLocation };
  }

  async getTeamWorkload() {
    // Return per-person assigned request counts
    const grouped = await this.prisma.supportRequest.groupBy({
      by: ['assignedToId'],
      where: { status: { notIn: ['CLOSED', 'RESOLVED'] }, assignedToId: { not: null } },
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 10,
    });

    return Promise.all(
      grouped.map(async (g: any) => {
        const user = g.assignedToId
          ? await this.prisma.user.findUnique({
              where: { id: g.assignedToId },
              select: { fullName: true },
            })
          : null;
        return { name: user?.fullName ?? 'Unassigned', count: g._count?.id ?? 0 };
      })
    );
  }

  async getFeedbackSummary() {
    const [agg, breakdown] = await Promise.all([
      this.prisma.requestFeedback.aggregate({
        _avg: { rating: true },
        _count: { id: true },
      }),
      this.prisma.requestFeedback.groupBy({
        by: ['rating'],
        _count: { id: true },
        orderBy: { rating: 'desc' },
      }),
    ]);

    const total = agg._count.id;
    const satisfied = breakdown.filter((b: any) => b.rating >= 4).reduce((s: number, b: any) => s + b._count.id, 0);

    return {
      totalRatings: total,
      averageRating: agg._avg.rating,
      ratingBreakdown: breakdown,
      satisfactionRate: total > 0 ? Math.round((satisfied / total) * 100) : null,
    };
  }
}
