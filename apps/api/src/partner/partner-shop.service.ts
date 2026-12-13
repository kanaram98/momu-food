import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  SHOP_ACTIVE_STATUSES,
  type ItemCreateInput,
  type ItemUpdateInput,
  type ShopStatusInput,
} from '@momu/shared';
import type { Shop } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PartnerShopService {
  constructor(private readonly prisma: PrismaService) {}

  /** Home screen header: my shop, my role, open/busy state and how many orders are open. */
  async me(shopId: string, staffRole: string) {
    const [shop, openOrders] = await Promise.all([
      this.prisma.shop.findUniqueOrThrow({ where: { id: shopId } }),
      this.prisma.order.count({ where: { shopId, status: { in: [...SHOP_ACTIVE_STATUSES] } } }),
    ]);
    return { ...this.shopView(shop), staffRole, openOrders };
  }

  /** Shop-Status screen: Open/Closed switch, busy mode and the most-orders limit. */
  async updateStatus(shopId: string, input: ShopStatusInput) {
    const shop = await this.prisma.shop.findUniqueOrThrow({ where: { id: shopId } });
    if (input.isOpen && shop.status !== 'active') {
      throw new ConflictException('Momu has not activated your shop yet');
    }
    const busy =
      input.busyExtraMin === undefined
        ? {}
        : input.busyExtraMin === 0
          ? { busyExtraMin: 0, busyUntil: null }
          : {
              busyExtraMin: input.busyExtraMin,
              busyUntil: new Date(Date.now() + input.busyForMin! * 60_000),
            };
    const updated = await this.prisma.shop.update({
      where: { id: shopId },
      data: {
        ...(input.isOpen !== undefined ? { isOpen: input.isOpen } : {}),
        ...(input.maxOpenOrders !== undefined ? { maxOpenOrders: input.maxOpenOrders } : {}),
        ...busy,
      },
    });
    return this.shopView(updated);
  }

  /** Shop-Menu screen: every category (hidden ones too) with its items. */
  menu(shopId: string) {
    return this.prisma.menuCategory.findMany({
      where: { shopId },
      orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        name: true,
        sort: true,
        active: true,
        items: {
          where: { active: true },
          orderBy: [{ sort: 'asc' }, { name: 'asc' }],
          select: { id: true, name: true, description: true, pricePaise: true, isVeg: true, inStock: true, sort: true },
        },
      },
    });
  }

  // ---------- Categories (owner) ----------

  async createCategory(shopId: string, name: string) {
    const last = await this.prisma.menuCategory.aggregate({ where: { shopId }, _max: { sort: true } });
    return this.prisma.menuCategory.create({
      data: { shopId, name, sort: (last._max.sort ?? -1) + 1 },
      select: { id: true, name: true, sort: true, active: true },
    });
  }

  async updateCategory(shopId: string, id: string, data: { name?: string; active?: boolean; sort?: number }) {
    await this.ownCategory(shopId, id);
    return this.prisma.menuCategory.update({
      where: { id },
      data,
      select: { id: true, name: true, sort: true, active: true },
    });
  }

  // ---------- Items ----------

  async createItem(shopId: string, input: ItemCreateInput) {
    await this.ownCategory(shopId, input.categoryId);
    return this.prisma.menuItem.create({ data: { ...input, shopId }, select: ITEM });
  }

  async updateItem(shopId: string, id: string, input: ItemUpdateInput) {
    await this.ownItem(shopId, id);
    if (input.categoryId) await this.ownCategory(shopId, input.categoryId);
    // A new price applies to new orders only: old orders keep their copied price.
    return this.prisma.menuItem.update({ where: { id }, data: input, select: ITEM });
  }

  /** Staff and owner: the quick In stock / Out switch. */
  async setStock(shopId: string, id: string, inStock: boolean) {
    await this.ownItem(shopId, id);
    return this.prisma.menuItem.update({ where: { id }, data: { inStock }, select: ITEM });
  }

  /** "All in stock" button for the morning start. */
  async allInStock(shopId: string) {
    const { count } = await this.prisma.menuItem.updateMany({
      where: { shopId, active: true, inStock: false },
      data: { inStock: true },
    });
    return { updated: count };
  }

  /** Removing hides the item; old orders still show its name and price. */
  async removeItem(shopId: string, id: string) {
    await this.ownItem(shopId, id);
    await this.prisma.menuItem.update({ where: { id }, data: { active: false } });
    return { removed: true };
  }

  private async ownCategory(shopId: string, id: string) {
    const found = await this.prisma.menuCategory.findFirst({ where: { id, shopId }, select: { id: true } });
    if (!found) throw new NotFoundException('Category not found');
  }

  private async ownItem(shopId: string, id: string) {
    const found = await this.prisma.menuItem.findFirst({ where: { id, shopId, active: true }, select: { id: true } });
    if (!found) throw new NotFoundException('Item not found');
  }

  private shopView(shop: Shop) {
    const busyOn = !!shop.busyUntil && shop.busyUntil > new Date();
    return {
      id: shop.id,
      name: shop.name,
      phone: shop.phone,
      addressText: shop.addressText,
      status: shop.status,
      isOpen: shop.isOpen,
      packagingPaise: shop.packagingPaise,
      avgPrepMin: shop.avgPrepMin,
      maxOpenOrders: shop.maxOpenOrders,
      busy: busyOn ? { extraMin: shop.busyExtraMin, until: shop.busyUntil } : null,
    };
  }
}

const ITEM = {
  id: true,
  categoryId: true,
  name: true,
  description: true,
  pricePaise: true,
  isVeg: true,
  inStock: true,
  sort: true,
} as const;
