import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ShopsService {
  // NestJS gives the cook the phone line automatically ("dependency injection")
  constructor(private readonly prisma: PrismaService) {}

  // All shops: only the fields the list needs (no menu = smaller, faster reply)
  findAll() {
    return this.prisma.shop.findMany({
      select: { id: true, name: true, addressText: true, isOpen: true },
      orderBy: { name: 'asc' },
    });
  }

  // One shop + its menu
  async findOne(id: string) {
    const shop = await this.prisma.shop.findUnique({
      where: { id },
      include: { menuItems: { orderBy: { name: 'asc' } } },
    });
    if (!shop) throw new NotFoundException('Shop not found'); // sends a proper 404
    return shop;
  }
}