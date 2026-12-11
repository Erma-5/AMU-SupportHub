import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction, AssetStatus } from '../common/enums';
import * as QRCode from 'qrcode';
import * as path from 'path';
import * as fs from 'fs';

export interface CreateAssetDto {
  name: string;
  description?: string;
  categoryId?: string;
  locationId?: string;
  department?: string;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  purchaseDate?: Date;
  warrantyExpiry?: Date;
}

@Injectable()
export class AssetsService {
  private assetCounter = 0;

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async create(dto: CreateAssetDto, actorId: string) {
    this.assetCounter++;
    const prefix = dto.categoryId ? 'ASSET' : 'ASSET';
    const assetTag = `${prefix}-${String(this.assetCounter).padStart(4, '0')}`;

    const asset = await this.prisma.asset.create({
      data: { ...dto, assetTag },
    });

    // Generate QR code pointing to the asset record URL
    const qrPath = await this.generateQr(asset.id, asset.assetTag);
    await this.prisma.asset.update({ where: { id: asset.id }, data: { qrCodePath: qrPath } });

    await this.audit.log({
      actorId,
      action: AuditAction.ASSET_CREATED,
      entityType: 'Asset',
      entityId: asset.id,
      outcome: 'SUCCESS',
    });

    return { ...asset, qrCodePath: qrPath };
  }

  findAll(filters: { status?: AssetStatus; locationId?: string }) {
    return this.prisma.asset.findMany({
      where: {
        ...(filters.status && { status: filters.status }),
        ...(filters.locationId && { locationId: filters.locationId }),
      },
      include: {
        location: true,
        _count: { select: { requests: true, maintenancePlans: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const asset = await this.prisma.asset.findUnique({
      where: { id },
      include: {
        location: true,
        requests: {
          select: { id: true, requestNumber: true, title: true, status: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        maintenanceHistory: {
          orderBy: { performedAt: 'desc' },
          take: 20,
        },
        maintenancePlans: true,
        dependencies: { include: { requiredAsset: { select: { id: true, name: true, assetTag: true } } } },
      },
    });
    if (!asset) throw new NotFoundException('Asset not found');
    return asset;
  }

  async findByTag(assetTag: string) {
    const asset = await this.prisma.asset.findUnique({ where: { assetTag } });
    if (!asset) throw new NotFoundException('Asset not found');
    return this.findOne(asset.id);
  }

  async update(id: string, data: Partial<CreateAssetDto> & { status?: AssetStatus }, actorId: string) {
    await this.findOne(id);
    const updated = await this.prisma.asset.update({ where: { id }, data });
    await this.audit.log({
      actorId,
      action: AuditAction.ASSET_UPDATED,
      entityType: 'Asset',
      entityId: id,
      outcome: 'SUCCESS',
    });
    return updated;
  }

  async getMaintenanceHistory(assetId: string) {
    await this.findOne(assetId);
    return this.prisma.assetMaintenanceHistory.findMany({
      where: { assetId },
      orderBy: { performedAt: 'desc' },
    });
  }

  async addDependency(dependentId: string, requiredId: string, type: string, notes: string, actorId: string) {
    return this.prisma.assetDependency.create({
      data: {
        dependentAssetId: dependentId,
        requiredAssetId: requiredId,
        relationshipType: type,
        notes,
        recordedBy: actorId,
      },
    });
  }

  async computeRiskScore(assetId: string): Promise<number> {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

    const [recentFaults, oldFaults, overdueTasks] = await Promise.all([
      this.prisma.supportRequest.count({
        where: { assetId, createdAt: { gte: thirtyDaysAgo } },
      }),
      this.prisma.supportRequest.count({
        where: { assetId, createdAt: { gte: ninetyDaysAgo, lt: thirtyDaysAgo } },
      }),
      this.prisma.maintenanceTask.count({
        where: { assetId, status: 'OVERDUE' },
      }),
    ]);

    // Transparent scoring formula — documented so it can be reviewed and adjusted
    const score = Math.min(
      (recentFaults * 3) + (oldFaults * 1) + (overdueTasks * 2),
      100,
    );

    await this.prisma.asset.update({ where: { id: assetId }, data: { riskScore: score } });
    return score;
  }

  // ─── Private ──────────────────────────────────────────────────────────────

  private async generateQr(assetId: string, assetTag: string): Promise<string> {
    const dir = './uploads/qr-codes';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const filePath = path.join(dir, `${assetTag}.png`);
    // The QR encodes a URL — the frontend resolves this to the asset record
    await QRCode.toFile(filePath, `amu-supporthub://assets/${assetId}`, {
      width: 256,
      margin: 2,
    });
    return filePath;
  }
}
