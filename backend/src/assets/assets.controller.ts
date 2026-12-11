import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards, Res } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { AssetsService, CreateAssetDto } from './assets.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/strategies/jwt.strategy';
import { AssetStatus } from '../common/enums';

@ApiTags('Assets')
@Controller('assets')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class AssetsController {
  constructor(private assetsService: AssetsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles('technician', 'admin', 'supervisor')
  @ApiOperation({ summary: 'Register a new asset and generate its QR code' })
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateAssetDto) {
    return this.assetsService.create(dto, user.sub);
  }

  @Get()
  @ApiOperation({ summary: 'List registered assets' })
  findAll(@Query('status') status?: AssetStatus, @Query('locationId') locationId?: string) {
    return this.assetsService.findAll({ status, locationId });
  }

  @Get('tag/:assetTag')
  @ApiOperation({ summary: 'Look up an asset by QR tag (used after scanning)' })
  findByTag(@Param('assetTag') assetTag: string) {
    return this.assetsService.findByTag(assetTag);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get asset details with maintenance history' })
  findOne(@Param('id') id: string) {
    return this.assetsService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles('technician', 'admin', 'supervisor')
  @ApiOperation({ summary: 'Update asset details or status' })
  update(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() data: Partial<CreateAssetDto> & { status?: AssetStatus },
  ) {
    return this.assetsService.update(id, data, user.sub);
  }

  @Get(':id/history')
  @ApiOperation({ summary: 'Get maintenance history for an asset' })
  getHistory(@Param('id') id: string) {
    return this.assetsService.getMaintenanceHistory(id);
  }

  @Get(':id/risk-score')
  @UseGuards(RolesGuard)
  @Roles('supervisor', 'admin')
  @ApiOperation({ summary: 'Compute and return inspection-priority risk score' })
  getRiskScore(@Param('id') id: string) {
    return this.assetsService.computeRiskScore(id).then((score) => ({ assetId: id, riskScore: score }));
  }

  @Post(':id/dependencies')
  @UseGuards(RolesGuard)
  @Roles('technician', 'admin')
  @ApiOperation({ summary: 'Record a dependency between two assets' })
  addDependency(
    @Param('id') dependentId: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: { requiredAssetId: string; relationshipType: string; notes?: string },
  ) {
    return this.assetsService.addDependency(
      dependentId, body.requiredAssetId, body.relationshipType, body.notes || '', user.sub,
    );
  }
}
