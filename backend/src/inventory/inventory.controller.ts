import { Controller, Get, Post, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { InventoryService, CreateItemDto, RecordTransactionDto } from './inventory.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/strategies/jwt.strategy';

@ApiTags('Inventory')
@Controller('inventory')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class InventoryController {
  constructor(private inventoryService: InventoryService) {}

  @Post('items')
  @UseGuards(RolesGuard)
  @Roles('admin', 'supervisor')
  @ApiOperation({ summary: 'Register a new spare-part / inventory item' })
  createItem(@Body() dto: CreateItemDto) {
    return this.inventoryService.createItem(dto);
  }

  @Get('items')
  @ApiOperation({ summary: 'List all inventory items' })
  findAll() {
    return this.inventoryService.findAll();
  }

  @Get('items/:id')
  findOne(@Param('id') id: string) {
    return this.inventoryService.findOne(id);
  }

  @Post('transactions')
  @UseGuards(RolesGuard)
  @Roles('technician', 'admin', 'supervisor')
  @ApiOperation({ summary: 'Record a stock receipt, usage, or adjustment' })
  recordTransaction(@Body() dto: RecordTransactionDto, @CurrentUser() user: JwtPayload) {
    return this.inventoryService.recordTransaction(dto, user.sub);
  }

  @Get('items/:id/history')
  @ApiOperation({ summary: 'Get transaction history for an inventory item' })
  getHistory(@Param('id') id: string) {
    return this.inventoryService.getTransactionHistory(id);
  }
}
