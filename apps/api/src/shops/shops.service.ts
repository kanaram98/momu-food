import { Injectable, NotFoundException } from '@nestjs/common';
import {
  distanceMeters,
  DRAFT_SETTINGS,
  estimateDelivery,
  MAX_DELIVERY_METERS,
  roadMeters,
  SHOP_ACTIVE_STATUSES,
  type LatLng,
} from '@momu/shared';
import { OPTION_GROUPS } from '../partner/partner-shop.service';
import { PrismaService } from '../prisma/prisma.service';

/** The shop fields needed to work out what a student sees (status, time, fee). */
type ShopRow = {
  id: string;
  name: string;
  addressText: string;
  isOpen: boolean;
  lat: number | null;
  lng: number | null;
  avgPrepMin: number;
  busyUntil: Date | null;
  busyExtraMin: number;
  maxOpenOrders: number | null;
  openTime: string | null;
  closeTime: string | null;
};

const SHOP_FIELDS = {
  id: true,
  name: true,
  addressText: true,
  isOpen: true,
  lat: true,
  lng: true,
  avgPrepMin: true,
  busyUntil: true,
  busyExtraMin: true,
  maxOpenOrders: true,
  openTime: true,
  closeTime: true,
} as const;

/**
 * Student app: browse shops and menus (doc 01 S-BRW-01, 04, 06).
 * Only active shops, visible categories and items. The shop's phone is never sent to students.
 */
@Injectable()
export class ShopsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Shop list. With the pin of the address in use, only shops that deliver there (within
   * 10 km), each with a delivery time. Open shops first, fastest first; closed ones last.
   */
  async findAll(pin?: LatLng) {
    const shops = await this.prisma.shop.findMany({ where: { status: 'active' }, select: SHOP_FIELDS });
    const [openOrders, menus] = await Promise.all([this.openOrderCounts(), this.menuSummaries()]);

    const list = shops
      .map((s) => {
        const menu = menus.get(s.id) ?? { categories: [], hasVeg: false, hasNonVeg: false };
        return {
          ...this.view(s, pin, openOrders.get(s.id) ?? 0),
          vegOnly: menu.hasVeg && !menu.hasNonVeg,
          /** For the veg-only switch (S-BRW-03): shops with no veg item are hidden. */
          hasVeg: menu.hasVeg,
          /** Category names with at least one item, for the category chips (S-BRW-03). */
          categories: menu.categories,
        };
      })
      .filter((s) => s.distanceM === null || s.distanceM <= MAX_DELIVERY_METERS);

    // Can order now, then fastest (no time known = after), then by name. Closed shops at the bottom.
    const rank = (s: (typeof list)[number]) => (s.canOrder ? 0 : s.isOpen ? 1 : 2);
    return list.sort(
      (a, b) =>
        rank(a) - rank(b) ||
        (a.delivery?.minMin ?? Infinity) - (b.delivery?.minMin ?? Infinity) ||
        a.name.localeCompare(b.name),
    );
  }

  /** One shop + its menu, grouped by category. With a pin: the delivery time to it. */
  async findOne(id: string, pin?: LatLng) {
    const shop = await this.prisma.shop.findFirst({
      where: { id, status: 'active' },
      select: {
        ...SHOP_FIELDS,
        packagingPaise: true,
        categories: {
          where: { active: true },
          orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            name: true,
            items: {
              where: { active: true },
              orderBy: [{ sort: 'asc' }, { name: 'asc' }],
              select: {
                id: true,
                name: true,
                description: true,
                pricePaise: true,
                isVeg: true,
                inStock: true,
                optionGroups: OPTION_GROUPS, // Half / Full, add-ons (S-BRW-05)
              },
            },
          },
        },
      },
    });
    if (!shop) throw new NotFoundException('Shop not found'); // sends a proper 404

    const open = await this.prisma.order.count({
      where: { shopId: id, status: { in: [...SHOP_ACTIVE_STATUSES] } },
    });
    const categories = shop.categories.filter((c) => c.items.length > 0); // no empty headings
    return {
      ...this.view(shop, pin, open),
      vegOnly: categories.every((c) => c.items.every((i) => i.isVeg)),
      packagingPaise: shop.packagingPaise,
      categories,
    };
  }

  /**
   * Search (doc 01 S-BRW-02): shop names and dish names, upper/lower case ignored, only from
   * shops that deliver to the pin. Shops first, then dishes with their shop.
   */
  async search(q: string, pin?: LatLng) {
    const shops = await this.findAll(pin);
    const words = q.toLowerCase();
    const byId = new Map(shops.map((s) => [s.id, s]));

    const items = await this.prisma.menuItem.findMany({
      where: {
        shopId: { in: [...byId.keys()] },
        active: true,
        category: { active: true },
        name: { contains: q, mode: 'insensitive' },
      },
      select: {
        id: true,
        name: true,
        description: true,
        pricePaise: true,
        isVeg: true,
        inStock: true,
        shopId: true,
        optionGroups: OPTION_GROUPS,
      },
      take: 50,
    });

    const dishes = items
      .map(({ shopId, ...item }) => {
        const shop = byId.get(shopId)!;
        return { ...item, shop: { id: shop.id, name: shop.name, canOrder: shop.canOrder, delivery: shop.delivery } };
      })
      // Dishes you can order now first, then by name.
      .sort(
        (a, b) =>
          Number(b.inStock && b.shop.canOrder) - Number(a.inStock && a.shop.canOrder) || a.name.localeCompare(b.name),
      );

    return { shops: shops.filter((s) => s.name.toLowerCase().includes(words)), dishes };
  }

  // ---------- helpers ----------

  /** What a student sees about a shop's state, distance, time and fee. */
  private view(s: ShopRow, pin: LatLng | undefined, openOrders: number) {
    const busyExtraMin = s.busyUntil && s.busyUntil > new Date() ? s.busyExtraMin : 0;
    const full = s.maxOpenOrders != null && openOrders >= s.maxOpenOrders;
    const shopPoint = s.lat != null && s.lng != null ? { lat: s.lat, lng: s.lng } : null;
    const distanceM = pin && shopPoint ? distanceMeters(shopPoint, pin) : null;
    const delivery =
      pin && shopPoint
        ? estimateDelivery({ prepMin: s.avgPrepMin, roadMeters: roadMeters(shopPoint, pin), busyExtraMin })
        : null;

    return {
      id: s.id,
      name: s.name,
      addressText: s.addressText,
      isOpen: s.isOpen,
      /** Busy mode: extra minutes on the delivery time (S-BRW-01 "Busy" tag). */
      busy: busyExtraMin > 0,
      /** "Not taking orders right now": the shop reached its most open orders. */
      full,
      canOrder: s.isOpen && !full,
      /** Opening hours, e.g. { open: '09:00', close: '22:30' }; empty = not set. */
      hours: s.openTime && s.closeTime ? { open: s.openTime, close: s.closeTime } : null,
      distanceM,
      /** e.g. { minMin: 30, maxMin: 40 }; empty without a pin or if the shop has no map point. */
      delivery,
      /** Draft flat fee [Proposal]; fees by distance come with the delivery fee slabs. */
      deliveryFeePaise: DRAFT_SETTINGS.deliveryFee,
    };
  }

  /** Orders each shop is still working on (placed, accepted, ready). */
  private async openOrderCounts(): Promise<Map<string, number>> {
    const rows = await this.prisma.order.groupBy({
      by: ['shopId'],
      where: { status: { in: [...SHOP_ACTIVE_STATUSES] } },
      _count: { _all: true },
    });
    return new Map(rows.map((r) => [r.shopId, r._count._all]));
  }

  /** Per shop: visible category names (with items) and whether it has veg / non-veg items. */
  private async menuSummaries() {
    const rows = await this.prisma.menuCategory.findMany({
      where: { active: true, shop: { status: 'active' } },
      orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
      select: { shopId: true, name: true, items: { where: { active: true }, select: { isVeg: true } } },
    });
    const out = new Map<string, { categories: string[]; hasVeg: boolean; hasNonVeg: boolean }>();
    for (const c of rows) {
      if (c.items.length === 0) continue;
      const m = out.get(c.shopId) ?? { categories: [], hasVeg: false, hasNonVeg: false };
      m.categories.push(c.name);
      m.hasVeg ||= c.items.some((i) => i.isVeg);
      m.hasNonVeg ||= c.items.some((i) => !i.isVeg);
      out.set(c.shopId, m);
    }
    return out;
  }
}
