import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { ClassifierService } from '../classifier/classifier.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';

@ApiTags('Analytics')
@Controller('analytics')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('supervisor', 'admin', 'management', 'service_desk')
@ApiBearerAuth()
export class AnalyticsController {
  constructor(
    private analyticsService: AnalyticsService,
    private classifierService: ClassifierService,
  ) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Management overview dashboard' })
  dashboard(@Query('from') from?: string, @Query('to') to?: string) {
    return this.analyticsService.getOverviewDashboard(
      from ? new Date(from) : undefined,
      to ? new Date(to) : undefined,
    );
  }

  @Get('trend')
  @ApiOperation({ summary: 'Daily request submission trend' })
  trend(@Query('days') days?: string) {
    return this.analyticsService.getRequestTrend(days ? parseInt(days) : 30);
  }

  @Get('recurring-faults')
  @ApiOperation({ summary: 'Assets and locations with repeated faults' })
  recurringFaults(@Query('minCount') minCount?: string) {
    return this.analyticsService.getRecurringFaults(minCount ? parseInt(minCount) : 3);
  }

  @Get('team-workload')
  @ApiOperation({ summary: 'Open request count by assignee' })
  teamWorkload() {
    return this.analyticsService.getTeamWorkload();
  }

  @Get('feedback')
  @ApiOperation({ summary: 'Average user satisfaction rating' })
  feedbackSummary() {
    return this.analyticsService.getFeedbackSummary();
  }

  @Get('classification-metrics')
  @Roles('supervisor', 'admin', 'management')
  @ApiOperation({ summary: 'AI classifier accuracy, source distribution, and latency metrics' })
  classificationMetrics() {
    return this.classifierService.getMetrics();
  }

  @Get('classification-pending')
  @Roles('service_desk', 'supervisor', 'admin')
  @ApiOperation({ summary: 'Classifications awaiting human review' })
  classificationPending() {
    return this.classifierService.getPendingReview();
  }
}
