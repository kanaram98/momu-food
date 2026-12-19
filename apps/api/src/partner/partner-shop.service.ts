import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  clockText,
  SHOP_ACTIVE_STATUSES,
  withinHours,
  type ItemCreateInput,
  type ItemOptionsInput,
  type ItemUpdateInput,
  type ShopProfileInput,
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
    // Doc 02 P-STAT-01 [Proposal]: opening only within the saved opening hours.
    if (input.isOpen && !shop.isOpen && !withinHours(shop.openTime, shop.closeTime)) {
      throw new ConflictException(
        `Your opening hours are ${clockText(shop.openTime!)} to ${clockText(shop.closeTime!)}. Change them in Shop profile to open now`,
      );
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
          select: { ...ITEM, optionGroups: OPTION_GROUPS },
        },
      },
    });
  }

  /** Owner: opening hours and the usual cooking time (doc 02 P-PROF-01). */
  async updateProfile(shopId: string, input: ShopProfileInput) {
    const updated = await this.prisma.shop.update({ where: { id: shopId }, data: input });
    return this.shopView(updated);
  }

  /** Help: "Report a problem" (doc 02 P-HELP-01). Momu reads these in the admin app (later). */
  async reportProblem(shopId: string, userId: string, text: string) {
    await this.prisma.problemReport.create({ data: { userId, shopId, app: 'partner', text } });
    return { sent: true };
  }

  /** New order of the categories, top first (doc 02 P-MENU-01). Every id must be this shop's. */
  async orderCategories(shopId: string, ids: string[]) {
    const mine = await this.prisma.menuCategory.findMany({ where: { shopId }, select: { id: true } });
    const known = new Set(mine.map((c) => c.id));
    if (ids.length !== known.size || !ids.every((id) => known.has(id))) {
      throw new ConflictException('The menu changed. Refresh and try again');
    }
    await this.prisma.$transaction(ids.map((id, sort) => this.prisma.menuCategory.update({ where: { id }, data: { sort } })));
    return this.menu(shopId);
  }

  /**
   * Item options (doc 02 P-MENU-02): the whole list is sent each time. Old groups are hidden,
   * not deleted, because past orders keep their own copies of what was chosen.
   */
  async setItemOptions(shopId: string, itemId: string, input: ItemOptionsInput) {
    await this.ownItem(shopId, itemId);
    await this.prisma.$transaction(async (tx) => {
      await tx.optionGroup.updateMany({ where: { itemId, active: true }, data: { active: false } });
      for (const [sort, g] of input.groups.entries()) {
        await tx.optionGroup.create({
          data: {
            itemId,
            name: g.name,
            minSelect: g.minSelect,
            maxSelect: g.maxSelect,
            sort,
            choices: { create: g.choices.map((c, i) => ({ name: c.name, pricePaise: c.pricePaise, sort: i })) },
          },
        });
      }
    });
    return this.prisma.menuItem.findUniqueOrThrow({
      where: { id: itemId },
      select: { ...ITEM, optionGroups: OPTION_GROUPS },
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
      commissionBp: shop.commissionBp,
      avgPrepMin: shop.avgPrepMin,
      maxOpenOrders: shop.maxOpenOrders,
      openTime: shop.openTime,
      closeTime: shop.closeTime,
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

/** The item's current options (doc 01 S-BRW-05), in menu order. */
export const OPTION_GROUPS = {
  where: { active: true },
  orderBy: { sort: 'asc' },
  select: {
    id: true,
    name: true,
    minSelect: true,
    maxSelect: true,
    choices: { orderBy: { sort: 'asc' }, select: { id: true, name: true, pricePaise: true } },
  },
} as const;
