import { Injectable } from '@nestjs/common';
import {
  indiaDate,
  indiaDates,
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
}

/**
 * Shop-Earnings, the sales part (doc 02 P-MONEY-01/02). The money rules (Momu's commission,
 * GST on it, refunds, cancel fees and payouts) are still [Proposal], so this shows only
 * what the shop sold: food and packaging at the shop's own prices. Owner only.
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

    const [sold, missed] = await Promise.all([
      this.prisma.order.findMany({
        where: { shopId, status: { in: [...SOLD] }, pickedAt: { gte: from } },
        select: {
          id: true,
          orderNo: true,
          status: true,
          pickedAt: true,
          itemsPaise: true,
          packagingPaise: true,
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
    const missedCount = (s: (typeof MISSED)[number]) =>
      missed.find((m) => m.status === s)?._count._all ?? 0;

    return {
      today: { date: indiaDate(now), ...totals(today) },
      week: {
        from: indiaDate(weekStart),
        ...totals(week),
        days: indiaDates(weekStart, now).map((date) => {
          const t = totals(week.filter((o) => indiaDate(o.pickedAt!) === date));
          return { date, orders: t.orders, totalPaise: t.totalPaise };
        }),
      },
      month: { from: indiaDate(monthStart), ...totals(since(monthStart)) },
      missedThisWeek: { rejected: missedCount('rejected'), expired: missedCount('expired') },
      todayOrders: today.map((o) => ({
        id: o.id,
        orderNo: o.orderNo,
        status: o.status,
        pickedAt: o.pickedAt,
        foodPaise: o.itemsPaise,
        packagingPaise: o.packagingPaise,
      })),
    };
  }
}

function totals(rows: SoldRow[]) {
  const foodPaise = rows.reduce((n, o) => n + o.itemsPaise, 0);
  const packagingPaise = rows.reduce((n, o) => n + o.packagingPaise, 0);
  return { orders: rows.length, foodPaise, packagingPaise, totalPaise: foodPaise + packagingPaise };
}
