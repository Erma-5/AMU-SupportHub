import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IncidentsService, CreateIncidentDto } from './incidents.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/strategies/jwt.strategy';
import { IncidentSeverity, IncidentStatus } from '../common/enums';

@ApiTags('Incidents')
@Controller('incidents')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class IncidentsController {
  constructor(private incidentsService: IncidentsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles('service_desk', 'supervisor', 'admin')
  @ApiOperation({ summary: 'Create a major incident' })
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateIncidentDto) {
    return this.incidentsService.create(user.sub, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List incidents' })
  findAll(@Query('status') status?: IncidentStatus, @Query('severity') severity?: IncidentSeverity) {
    return this.incidentsService.findAll({ status, severity });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get incident details with linked requests' })
  findOne(@Param('id') id: string) {
    return this.incidentsService.findOne(id);
  }

  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles('service_desk', 'supervisor', 'admin')
  @ApiOperation({ summary: 'Update incident status' })
  updateStatus(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: { status: IncidentStatus; resolutionSummary?: string },
  ) {
    return this.incidentsService.updateStatus(id, user.sub, body.status, body.resolutionSummary);
  }

  @Post(':id/requests/:requestId')
  @UseGuards(RolesGuard)
  @Roles('service_desk', 'supervisor', 'admin')
  @ApiOperation({ summary: 'Link a support request to this incident' })
  linkRequest(
    @Param('id') incidentId: string,
    @Param('requestId') requestId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.incidentsService.linkRequest(incidentId, requestId, user.sub);
  }

  @Post(':id/updates')
  @UseGuards(RolesGuard)
  @Roles('service_desk', 'supervisor', 'admin')
  @ApiOperation({ summary: 'Post a status update to the incident' })
  addUpdate(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: { content: string; publishToUsers: boolean },
  ) {
    return this.incidentsService.addStatusUpdate(id, body.content, body.publishToUsers, user.sub);
  }
}
