import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import {
  MaintenanceService,
  CreateMaintenancePlanDto,
  CreateMaintenanceTaskDto,
} from './maintenance.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/strategies/jwt.strategy';
import { MaintenanceTaskStatus } from '../common/enums';

@ApiTags('Maintenance')
@Controller('maintenance')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class MaintenanceController {
  constructor(private maintenanceService: MaintenanceService) {}

  @Post('plans')
  @UseGuards(RolesGuard)
  @Roles('technician', 'supervisor', 'admin')
  @ApiOperation({ summary: 'Create a preventive maintenance plan for an asset' })
  createPlan(@Body() dto: CreateMaintenancePlanDto) {
    return this.maintenanceService.createPlan(dto);
  }

  @Get('plans')
  @ApiOperation({ summary: 'List all maintenance plans' })
  findPlans(@Query('assetId') assetId?: string) {
    return this.maintenanceService.findAllPlans(assetId);
  }

  @Get('plans/:id')
  @ApiOperation({ summary: 'Get a single maintenance plan with its tasks' })
  findOnePlan(@Param('id') id: string) {
    return this.maintenanceService.findOnePlan(id);
  }

  @Post('tasks')
  @UseGuards(RolesGuard)
  @Roles('technician', 'supervisor', 'admin')
  @ApiOperation({ summary: 'Create a standalone maintenance task' })
  createTask(@Body() dto: CreateMaintenanceTaskDto) {
    return this.maintenanceService.createTask(dto);
  }

  @Get('tasks')
  @ApiOperation({ summary: 'List maintenance tasks with optional filters' })
  findTasks(
    @Query('status') status?: MaintenanceTaskStatus,
    @Query('assignedToId') assignedToId?: string,
    @CurrentUser() user?: JwtPayload,
  ) {
    // Technicians only see their own tasks; privileged staff see all
    const isBasicTech = user?.roles.every((r) => r === 'technician');
    return this.maintenanceService.findTasks({
      status,
      assignedToId: assignedToId ?? (isBasicTech ? user?.sub : undefined),
    });
  }

  @Patch('tasks/:id/complete')
  @UseGuards(RolesGuard)
  @Roles('technician', 'supervisor', 'admin')
  @ApiOperation({ summary: 'Mark a maintenance task as completed' })
  completeTask(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: { checklistResults?: Record<string, boolean>; notes: string },
  ) {
    return this.maintenanceService.completeTask(id, user.sub, body.checklistResults ?? {}, body.notes);
  }
}
