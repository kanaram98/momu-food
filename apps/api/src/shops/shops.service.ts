import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Student app: browse shops and menus. Only active shops, visible categories and items. */
@Injectable()
export class ShopsService {
  // NestJS gives the cook the phone line automatically ("dependency injection")
  constructor(private readonly prisma: PrismaService) {}

  // All shops: only the fields the list needs (no menu = smaller, faster reply)
  findAll() {
    return this.prisma.shop.findMany({
      where: { status: 'active' },
      select: { id: true, name: true, addressText: true, isOpen: true },
      orderBy: { name: 'asc' },
    });
  }

  // One shop + its menu, grouped by category. The shop's phone is never sent to students.
  async findOne(id: string) {
    const shop = await this.prisma.shop.findFirst({
      where: { id, status: 'active' },
      select: {
        id: true,
        name: true,
        addressText: true,
        isOpen: true,
        packagingPaise: true,
        avgPrepMin: true,
        categories: {
          where: { active: true },
          orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            name: true,
            items: {
              where: { active: true },
              orderBy: [{ sort: 'asc' }, { name: 'asc' }],
              select: { id: true, name: true, description: true, pricePaise: true, isVeg: true, inStock: true },
            },
          },
        },
      },
    });
    if (!shop) throw new NotFoundException('Shop not found'); // sends a proper 404
    return shop;
  }
}
