import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

export interface CreateItemDto {
  name: string;
  description?: string;
  unit: string;
  minimumThreshold?: number;
  location?: string;
}

export interface RecordTransactionDto {
  itemId: string;
  quantity: number; // positive = receipt, negative = usage/disposal
  transactionType: 'RECEIPT' | 'USAGE' | 'ADJUSTMENT' | 'DISPOSAL';
  assetId?: string;
  workOrderId?: string;
  reference?: string;
  notes?: string;
}

@Injectable()
export class InventoryService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  createItem(dto: CreateItemDto) {
    return this.prisma.inventoryItem.create({ data: dto });
  }

  findAll() {
    return this.prisma.inventoryItem.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const item = await this.prisma.inventoryItem.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Inventory item not found');
    return item;
  }

  async recordTransaction(dto: RecordTransactionDto, performedBy: string) {
    const item = await this.findOne(dto.itemId);

    const newStock = item.currentStock + dto.quantity;
    if (newStock < 0) {
      throw new BadRequestException(
        `Insufficient stock. Current: ${item.currentStock}, requested: ${Math.abs(dto.quantity)}`,
      );
    }

    const [tx] = await this.prisma.$transaction([
      this.prisma.inventoryTransaction.create({
        data: {
          itemId: dto.itemId,
          assetId: dto.assetId ?? null,
          workOrderId: dto.workOrderId ?? null,
          transactionType: dto.transactionType,
          quantity: dto.quantity,
          reference: dto.reference ?? null,
          performedBy,
          notes: dto.notes ?? null,
        },
      }),
      this.prisma.inventoryItem.update({
        where: { id: dto.itemId },
        data: { currentStock: newStock },
      }),
    ]);

    // Alert when stock falls below threshold
    if (newStock <= item.minimumThreshold && newStock >= 0) {
      // Notify inventory manager (simplified: just log it — hook up user later)
      this.prisma.notification.create({
        data: {
          userId: performedBy, // in production route to inventory manager role
          title: 'Low stock alert',
          body: `Item "${item.name}" stock (${newStock} ${item.unit}) is at or below the minimum threshold (${item.minimumThreshold}).`,
          link: `/inventory/${dto.itemId}`,
        },
      }).catch(() => {});
    }

    return tx;
  }

  getTransactionHistory(itemId: string) {
    return this.prisma.inventoryTransaction.findMany({
      where: { itemId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
