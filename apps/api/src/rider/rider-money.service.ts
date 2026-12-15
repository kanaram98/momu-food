import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  areaOf,
  indiaDate,
  indiaDates,
  startOfIndiaDay,
  startOfIndiaWeek,
  type DispatchArea,
  type RiderHistoryQuery,
} from '@momu/shared';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { activeAreas, cashHeld } from './rider-data';

/** Orders that earn the rider pay: delivered, and undelivered (student not reachable, trip paid [Proposal]). */
const PAID = ['delivered', 'undelivered'] as const;
/** Orders the History screen lists: paid ones, and ones Momu cancelled while the rider had them. */
const FINISHED = [...PAID, 'cancelled'] as const;

const PAST_ORDER = {
  id: true,
  orderNo: true,
  status: true,
  closedAt: true,
  riderPayPaise: true,
  paymentMethod: true,
  paymentStatus: true,
  grandTotalPaise: true,
  tripMeters: true,
  dropLat: true,
  dropLng: true,
  shop: { select: { name: true } },
} satisfies Prisma.OrderSelect;
type PastRow = Prisma.OrderGetPayload<{ select: typeof PAST_ORDER }>;

/**
 * The rider's Money and History screens (doc 03 R-EARN-01, R-CASH-01, R-HIS-01). Read only:
 * pay is fixed on each order when the rider accepts it. Daily netting (what Momu pays the
 * rider, or the rider pays Momu) comes in a later change with its own ledger.
 */
@Injectable()
export class RiderMoneyService {
  constructor(private readonly prisma: PrismaService) {}

  /** Today's pay with each order, this week's total day by day, and the cash the rider holds. */
  async earnings(userId: string, now = new Date()) {
    const rider = await this.prisma.rider.findUnique({
      where: { userId },
      select: { cashLimitPaise: true },
    });
    if (!rider)
      throw new ForbiddenException('Not registered with Momu. Call Momu to join as a rider');
    const dayStart = startOfIndiaDay(now);
    const weekStart = startOfIndiaWeek(now);

    const [week, areas, cash] = await Promise.all([
      this.prisma.order.findMany({
        where: { riderId: userId, status: { in: [...PAID] }, closedAt: { gte: weekStart } },
        select: PAST_ORDER,
        orderBy: { closedAt: 'desc' },
      }),
      activeAreas(this.prisma),
      cashHeld(this.prisma, [userId]),
    ]);

    const today = week.filter((o) => o.closedAt! >= dayStart);
    const days = indiaDates(weekStart, now).map((date) => {
      const rows = week.filter((o) => indiaDate(o.closedAt!) === date);
      return { date, orders: rows.length, payPaise: sum(rows) };
    });
    return {
      today: {
        date: indiaDate(now),
        orders: today.length,
        payPaise: sum(today),
        list: today.map((o) => pastView(o, areas)),
      },
      week: { from: indiaDate(weekStart), orders: week.length, payPaise: sum(week), days },
      cashHeldPaise: cash.get(userId) ?? 0,
      cashLimitPaise: rider.cashLimitPaise,
    };
  }

  /** Past orders, newest first, a page at a time. */
  async history(userId: string, q: RiderHistoryQuery) {
    const rows = await this.prisma.order.findMany({
      where: {
        riderId: userId,
        status: { in: [...FINISHED] },
        closedAt: q.before ? { lt: new Date(q.before) } : { not: null },
      },
      select: PAST_ORDER,
      orderBy: { closedAt: 'desc' },
      take: q.limit + 1, // one extra tells whether there is another page
    });
    const areas = await activeAreas(this.prisma);
    const page = rows.slice(0, q.limit);
    return {
      orders: page.map((o) => pastView(o, areas)),
      nextBefore: rows.length > q.limit ? page.at(-1)!.closedAt!.toISOString() : null,
    };
  }
}

const sum = (rows: PastRow[]) => rows.reduce((t, o) => t + o.riderPayPaise, 0);

/** One past order. No student details: the rider never sees them after the order ends (R-ORD-03). */
function pastView(o: PastRow, areas: DispatchArea[]) {
  const paid = (PAID as readonly string[]).includes(o.status);
  return {
    id: o.id,
    orderNo: o.orderNo,
    status: o.status as (typeof FINISHED)[number],
    closedAt: o.closedAt!,
    shopName: o.shop.name,
    dropArea:
      o.dropLat != null && o.dropLng != null
        ? (areaOf({ lat: o.dropLat, lng: o.dropLng }, areas)?.name ?? null)
        : null,
    tripMeters: o.tripMeters,
    payPaise: paid ? o.riderPayPaise : 0,
    // Cash the rider took from the student on this order (it adds to the cash held).
    cashCollectedPaise:
      o.paymentMethod === 'cod' && o.paymentStatus === 'cod_collected' ? o.grandTotalPaise : 0,
  };
}
