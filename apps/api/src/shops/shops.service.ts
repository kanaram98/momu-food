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
    const [openOrders, nonVeg] = await Promise.all([this.openOrderCounts(), this.shopsWithNonVeg()]);

    const list = shops
      .map((s) => ({ ...this.view(s, pin, openOrders.get(s.id) ?? 0), vegOnly: !nonVeg.has(s.id) }))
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
              select: { id: true, name: true, description: true, pricePaise: true, isVeg: true, inStock: true },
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

  /** Shops with at least one non-veg item on the visible menu (the rest get the veg-only tag). */
  private async shopsWithNonVeg(): Promise<Set<string>> {
    const rows = await this.prisma.menuItem.findMany({
      where: { isVeg: false, active: true, category: { active: true } },
      select: { shopId: true },
      distinct: ['shopId'],
    });
    return new Set(rows.map((r) => r.shopId));
  }
}
