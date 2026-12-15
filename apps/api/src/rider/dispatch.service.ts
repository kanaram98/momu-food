import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { rankRiders, RIDER_RULES, riderPay, type DispatchRider } from '@momu/shared';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { activeAreas, cashHeld, headingActive, NEEDS_RIDER, RIDER_ACTIVE } from './rider-data';

const EVERY_MS = 3000;

/**
 * Gives orders to riders (doc 03 section 6). Every 3 seconds:
 * 1. offers nobody answered in 30 seconds time out;
 * 2. offers that no longer make sense are withdrawn (order cancelled or taken, rider went
 *    Busy or Offline);
 * 3. each order the shop accepted that has no rider and no open offer is offered to the
 *    best free rider: "Heading to" matches first, then the nearest (rankRiders in @momu/shared).
 * A rider who skipped or missed an order gets it again only after 2 minutes (and a rider
 * who accepted and then gave it back, never).
 * The booking starts while the food is cooking, as soon as the shop accepts.
 * Later this moves to the job queue (BullMQ) from doc 06.
 */
@Injectable()
export class DispatchService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Dispatch');
  private timer?: NodeJS.Timeout;
  private running = false;
  private warnedNoRider = new Set<string>();

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.tick(), EVERY_MS);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private async tick() {
    if (this.running) return; // the last round is still going
    this.running = true;
    try {
      await this.run();
    } catch (e) {
      this.log.error(e);
    } finally {
      this.running = false;
    }
  }

  async run(now = new Date()) {
    // 1. Nobody answered in 30 seconds.
    await this.prisma.dispatchOffer.updateMany({
      where: { response: 'pending', expiresAt: { lte: now } },
      data: { response: 'timeout', respondedAt: now },
    });

    // 2. The order or the rider changed meanwhile.
    await this.prisma.dispatchOffer.updateMany({
      where: {
        response: 'pending',
        OR: [
          { order: { status: { notIn: [...NEEDS_RIDER] } } },
          { order: { riderId: { not: null } } },
          { rider: { state: { not: 'available' } } },
          { rider: { paused: true } },
        ],
      },
      data: { response: 'withdrawn', respondedAt: now },
    });

    // 3. Orders waiting for a rider, oldest first.
    const orders = await this.prisma.order.findMany({
      where: {
        status: { in: [...NEEDS_RIDER] },
        riderId: null,
        dropLat: { not: null },
        dropLng: { not: null },
        shop: { lat: { not: null }, lng: { not: null } },
        offers: { none: { response: 'pending' } },
      },
      orderBy: { acceptedAt: 'asc' },
      take: 50,
      select: {
        id: true,
        orderNo: true,
        paymentMethod: true,
        tripMeters: true,
        dropLat: true,
        dropLng: true,
        acceptedAt: true,
        shop: { select: { lat: true, lng: true } },
        offers: { select: { riderId: true, response: true, respondedAt: true } },
      },
    });
    if (!orders.length) return;

    const [riders, areas] = await Promise.all([this.freeRiders(now), activeAreas(this.prisma)]);
    const busyNow = new Set<string>(); // riders given an offer in this round

    for (const o of orders) {
      const recently = now.getTime() - RIDER_RULES.reofferAfterMin * 60_000;
      const tried = new Set(
        o.offers
          .filter((x) => x.response === 'accepted' || !x.respondedAt || x.respondedAt.getTime() > recently)
          .map((x) => x.riderId),
      );
      const ranked = rankRiders(
        { pickup: { lat: o.shop.lat!, lng: o.shop.lng! }, drop: { lat: o.dropLat!, lng: o.dropLng! }, cod: o.paymentMethod === 'cod' },
        riders.filter((r) => !tried.has(r.id) && !busyNow.has(r.id)),
        areas,
      );
      const best = ranked[0];
      if (!best) {
        this.noRider(o.id, o.orderNo, o.acceptedAt, now);
        continue;
      }
      const pay = riderPay({ tripMeters: o.tripMeters ?? 0, at: now });
      try {
        await this.prisma.$transaction([
          this.prisma.dispatchOffer.create({
            data: {
              orderId: o.id,
              riderId: best.riderId,
              offeredAt: now,
              expiresAt: new Date(now.getTime() + RIDER_RULES.offerSeconds * 1000),
              score: best.score,
              routeMatch: best.routeMatch,
              payPaise: pay.total,
              riderMeters: best.riderMeters,
            },
          }),
          this.prisma.orderEvent.create({
            data: {
              orderId: o.id,
              event: 'offer_sent',
              actorType: 'system',
              data: { riderId: best.riderId, payPaise: pay.total, riderMeters: best.riderMeters, routeMatch: best.routeMatch },
            },
          }),
        ]);
        busyNow.add(best.riderId);
        this.warnedNoRider.delete(o.id);
      } catch (e) {
        // Another offer for this order or rider was made at the same moment: try next round.
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') continue;
        throw e;
      }
    }
  }

  /** Riders who can get an offer now: Available, checked, recent location, nothing open. */
  private async freeRiders(now: Date): Promise<DispatchRider[]> {
    const rows = await this.prisma.rider.findMany({
      where: {
        state: 'available',
        paused: false,
        kycStatus: 'verified',
        lastLat: { not: null },
        lastLng: { not: null },
        lastSeenAt: { gte: new Date(now.getTime() - RIDER_RULES.freshLocationMin * 60_000) },
        offers: { none: { response: 'pending' } },
        // One order at a time for now (a second order on the same trip comes in Phase R5).
        orders: { none: { status: { in: [...RIDER_ACTIVE] } } },
      },
      select: { userId: true, lastLat: true, lastLng: true, headingAreaId: true, headingSetAt: true, cashLimitPaise: true },
    });
    const cash = await cashHeld(this.prisma, rows.map((r) => r.userId));
    return rows.map((r) => ({
      id: r.userId,
      at: { lat: r.lastLat!, lng: r.lastLng! },
      headingAreaId: headingActive(r.headingSetAt, now) ? r.headingAreaId : null,
      cashHeldPaise: cash.get(r.userId) ?? 0,
      cashLimitPaise: r.cashLimitPaise,
    }));
  }

  /**
   * No free rider near the shop. Momu keeps trying every 3 seconds; after 5 minutes the
   * server log says so once. (The shop delivering itself, P-ORD-10, comes with the shop app.)
   */
  private noRider(orderId: string, orderNo: string, acceptedAt: Date | null, now: Date) {
    if (!acceptedAt || this.warnedNoRider.has(orderId)) return;
    if (now.getTime() - acceptedAt.getTime() >= RIDER_RULES.noRiderMin * 60_000) {
      this.warnedNoRider.add(orderId);
      this.log.warn(`${orderNo}: no rider has taken this order for ${RIDER_RULES.noRiderMin} minutes`);
    }
  }
}
