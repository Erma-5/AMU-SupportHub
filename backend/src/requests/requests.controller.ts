import {
  Controller, Get, Post, Patch, Param, Body,
  Query, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { RequestsService } from './requests.service';
import { CreateRequestDto } from './dto/create-request.dto';
import { UpdateRequestDto } from './dto/update-request.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/strategies/jwt.strategy';
import { RequestStatus } from '../common/enums';

@ApiTags('Support Requests')
@Controller('requests')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class RequestsController {
  constructor(private requestsService: RequestsService) {}

  @Post()
  @ApiOperation({ summary: 'Submit a new support request' })
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateRequestDto) {
    return this.requestsService.create(user.sub, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List support requests (filtered by role)' })
  @ApiQuery({ name: 'status', enum: RequestStatus, required: false })
  @ApiQuery({ name: 'categoryId', required: false })
  @ApiQuery({ name: 'locationId', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  findAll(
    @CurrentUser() user: JwtPayload,
    @Query('status') status?: RequestStatus,
    @Query('categoryId') categoryId?: string,
    @Query('locationId') locationId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    // Students and basic staff see only their own requests
    const isBasicUser = user.roles.every((r) => ['student', 'staff'].includes(r));
    return this.requestsService.findAll({
      status,
      categoryId,
      locationId,
      reporterId: isBasicUser ? user.sub : undefined,
      page: page ? parseInt(page) : undefined,
      limit: limit ? parseInt(limit) : undefined,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single request with full history' })
  findOne(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.requestsService.findOne(id, user.sub, user.roles);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update request status, priority, assignment, or add a note' })
  update(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateRequestDto,
  ) {
    return this.requestsService.update(id, user.sub, dto, user.roles);
  }

  @Post(':id/feedback')
  @ApiOperation({ summary: 'Submit satisfaction feedback on a resolved/closed request' })
  submitFeedback(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: { rating: number; comment?: string },
  ) {
    return this.requestsService.submitFeedback(id, user.sub, body.rating, body.comment);
  }

  @Get(':id/duplicates')
  @UseGuards(RolesGuard)
  @Roles('service_desk', 'admin', 'supervisor')
  @ApiOperation({ summary: 'Get unconfirmed duplicate suggestions for a request' })
  getDuplicates(@Param('id') id: string) {
    return this.requestsService.getDuplicateSuggestions(id);
  }

  @Post(':originalId/duplicates/:duplicateId/confirm')
  @UseGuards(RolesGuard)
  @Roles('service_desk', 'admin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm a duplicate relationship between two requests' })
  confirmDuplicate(
    @Param('originalId') originalId: string,
    @Param('duplicateId') duplicateId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.requestsService.confirmDuplicate(originalId, duplicateId, user.sub);
  }

  @Post(':originalId/duplicates/:duplicateId/reject')
  @UseGuards(RolesGuard)
  @Roles('service_desk', 'admin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Dismiss a duplicate suggestion' })
  rejectDuplicate(
    @Param('originalId') originalId: string,
    @Param('duplicateId') duplicateId: string,
  ) {
    return this.requestsService.rejectDuplicate(originalId, duplicateId);
  }

  // ─── Classification endpoints ────────────────────────────────────────────

  @Get(':id/classification')
  @ApiOperation({ summary: 'Get AI classification result for a request' })
  getClassification(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.requestsService.getClassification(id, user.sub, user.roles);
  }

  @Patch(':id/classification/review')
  @UseGuards(RolesGuard)
  @Roles('service_desk', 'supervisor', 'admin')
  @ApiOperation({ summary: 'Approve or correct an AI classification (privileged staff only)' })
  reviewClassification(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: {
      approved: boolean;
      correctedCategory?: string;
      correctedPriority?: string;
      correctionReason?: string;
    },
  ) {
    return this.requestsService.reviewClassification(id, user.sub, body);
  }
}
