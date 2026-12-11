import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateLocationDto {
  campus: string;
  building?: string;
  floor?: string;
  room?: string;
  description?: string;
}

@Injectable()
export class LocationsService {
  constructor(private prisma: PrismaService) {}

  create(dto: CreateLocationDto) {
    return this.prisma.location.create({ data: dto });
  }

  findAll(campus?: string) {
    return this.prisma.location.findMany({
      where: { isActive: true, ...(campus && { campus }) },
      orderBy: [{ campus: 'asc' }, { building: 'asc' }, { room: 'asc' }],
    });
  }

  async findOne(id: string) {
    const loc = await this.prisma.location.findUnique({ where: { id } });
    if (!loc) throw new NotFoundException('Location not found');
    return loc;
  }

  async update(id: string, data: Partial<CreateLocationDto>) {
    await this.findOne(id);
    return this.prisma.location.update({ where: { id }, data });
  }

  async deactivate(id: string) {
    await this.findOne(id);
    return this.prisma.location.update({ where: { id }, data: { isActive: false } });
  }
}
