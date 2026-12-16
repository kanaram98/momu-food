import { Injectable } from '@nestjs/common';
import {
  indiaDate,
  indiaDates,
  otherAppsCost,
  shopShare,
  startOfIndiaDay,
  startOfIndiaMonth,
  startOfIndiaWeek,
} from '@momu/shared';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Orders the shop has sold: the rider took the food (picked up, then delivered or not).
 * They are counted on the day of pick-up.
 */
const SOLD = ['picked_up', 'delivered', 'undelivered'] as const;
/** Orders the shop let go: said no, or did not answer in time. */
const MISSED = ['rejected', 'expired'] as const;

interface SoldRow {
  id: string;
  orderNo: string;
  status: string;
  pickedAt: Date | null;
  itemsPaise: number;
  packagingPaise: number;
  commissionBp: number;
}

/**
 * Shop-Earnings (doc 02 P-MONEY-01/02/04): what the shop sold, Momu's commission and GST on
 * it (each order at the rate it was placed with), the shop's share, and about how much less
 * that is than on other apps. Refunds caused by the shop, cancel fees and payouts come with
 * the payout ledger. Owner only.
 */
@Injectable()
export class PartnerSalesService {
  constructor(private readonly prisma: PrismaService) {}

  async sales(shopId: string, now = new Date()) {
    const dayStart = startOfIndiaDay(now);
    const weekStart = startOfIndiaWeek(now);
    const monthStart = startOfIndiaMonth(now);
    // The week can start in the month before, so read from whichever is earlier.
    const from = weekStart < monthStart ? weekStart : monthStart;

    const [shop, sold, missed] = await Promise.all([
      this.prisma.shop.findUniqueOrThrow({ where: { id: shopId }, select: { commissionBp: true } }),
      this.prisma.order.findMany({
        where: { shopId, status: { in: [...SOLD] }, pickedAt: { gte: from } },
        select: {
          id: true,
          orderNo: true,
          status: true,
          pickedAt: true,
          itemsPaise: true,
          packagingPaise: true,
          commissionBp: true,
        },
        orderBy: { pickedAt: 'desc' },
      }),
      this.prisma.order.groupBy({
        by: ['status'],
        where: { shopId, status: { in: [...MISSED] }, placedAt: { gte: weekStart } },
        _count: { _all: true },
      }),
    ]);

    const since = (start: Date) => sold.filter((o) => o.pickedAt! >= start);
    const today = since(dayStart);
    const week = since(weekStart);
    const month = totals(since(monthStart));
    const missedCount = (s: (typeof MISSED)[number]) =>
      missed.find((m) => m.status === s)?._count._all ?? 0;
    const otherApps = otherAppsCost(month.foodPaise);

    return {
      commissionBp: shop.commissionBp,
      today: { date: indiaDate(now), ...totals(today) },
      week: {
        from: indiaDate(weekStart),
        ...totals(week),
        days: indiaDates(weekStart, now).map((date) => {
          const t = totals(week.filter((o) => indiaDate(o.pickedAt!) === date));
          return { date, orders: t.orders, totalPaise: t.totalPaise, sharePaise: t.sharePaise };
        }),
      },
      month: {
        from: indiaDate(monthStart),
        ...month,
        // An estimate, shown as one: other apps' usual commission + GST on the same food.
        otherAppsCostPaise: otherApps,
        savedPaise: Math.max(0, otherApps - month.commissionPaise - month.commissionGstPaise),
      },
      missedThisWeek: { rejected: missedCount('rejected'), expired: missedCount('expired') },
      todayOrders: today.map((o) => ({
        id: o.id,
        orderNo: o.orderNo,
        status: o.status,
        pickedAt: o.pickedAt,
        foodPaise: o.itemsPaise,
        packagingPaise: o.packagingPaise,
        commissionBp: o.commissionBp,
        ...shopShare(o.itemsPaise, o.packagingPaise, o.commissionBp),
      })),
    };
  }
}

function totals(rows: SoldRow[]) {
  let foodPaise = 0;
  let packagingPaise = 0;
  let commissionPaise = 0;
  let commissionGstPaise = 0;
  let sharePaise = 0;
  for (const o of rows) {
    const s = shopShare(o.itemsPaise, o.packagingPaise, o.commissionBp);
    foodPaise += o.itemsPaise;
    packagingPaise += o.packagingPaise;
    commissionPaise += s.commissionPaise;
    commissionGstPaise += s.commissionGstPaise;
    sharePaise += s.sharePaise;
  }
  return {
    orders: rows.length,
    foodPaise,
    packagingPaise,
    totalPaise: foodPaise + packagingPaise,
    commissionPaise,
    commissionGstPaise,
    sharePaise,
  };
}
