import { RIDER_RULES, type DispatchArea } from '@momu/shared';
import type { OrderStatus } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/** Orders that still need a rider: the shop accepted them and nobody picked them up yet. */
export const NEEDS_RIDER = ['accepted', 'ready'] as const satisfies readonly OrderStatus[];

/** Orders a rider is working on (from accepting the offer until delivered). */
export const RIDER_ACTIVE = ['accepted', 'ready', 'picked_up'] as const satisfies readonly OrderStatus[];

/** "Heading to" counts only for 60 minutes after it was set (doc 03 R-HEAD-01 [Proposal]). */
export function headingActive(setAt: Date | null, now = new Date()): boolean {
  return !!setAt && now.getTime() - setAt.getTime() < RIDER_RULES.headingExpiryMin * 60_000;
}

/** The active "Heading to" areas, in the shape the dispatch rules use. */
export async function activeAreas(prisma: PrismaService): Promise<(DispatchArea & { sort: number })[]> {
  const rows = await prisma.area.findMany({ where: { active: true }, orderBy: [{ sort: 'asc' }, { name: 'asc' }] });
  return rows.map((a) => ({ id: a.id, name: a.name, center: { lat: a.lat, lng: a.lng }, radiusM: a.radiusM, sort: a.sort }));
}

/**
 * Cash each rider is carrying: cash-on-delivery orders they collected. Until the money
 * ledger and daily netting (Phase R4) exist, nothing is subtracted.
 */
export async function cashHeld(prisma: PrismaService, riderIds: string[]): Promise<Map<string, number>> {
  if (!riderIds.length) return new Map();
  const rows = await prisma.order.groupBy({
    by: ['riderId'],
    where: { riderId: { in: riderIds }, paymentMethod: 'cod', paymentStatus: 'cod_collected' },
    _sum: { grandTotalPaise: true },
  });
  return new Map(rows.map((r) => [r.riderId!, r._sum.grandTotalPaise ?? 0]));
}
