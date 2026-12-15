import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { areaOf, RIDER_RULES, riderPay, riderStep, type DispatchArea } from '@momu/shared';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { activeAreas, NEEDS_RIDER, RIDER_ACTIVE } from './rider-data';

/** What the rider sees in an offer (doc 03 R-OFFER-01, prototype Rider-Offer). */
const OFFER = {
  id: true,
  offeredAt: true,
  expiresAt: true,
  routeMatch: true,
  payPaise: true,
  riderMeters: true,
  rider: { select: { headingArea: { select: { name: true } } } },
  order: {
    select: {
      orderNo: true,
      paymentMethod: true,
      grandTotalPaise: true,
      tripMeters: true,
      dropLat: true,
      dropLng: true,
      dropSnapshot: true,
      prepMin: true,
      acceptedAt: true,
      readyAt: true,
      items: { select: { qty: true } },
      shop: { select: { name: true, addressText: true, lat: true, lng: true } },
    },
  },
} satisfies Prisma.DispatchOfferSelect;

/** An order the rider has taken, until it is delivered (doc 03 section 5.4). */
const ACTIVE_ORDER = {
  id: true,
  orderNo: true,
  status: true,
  paymentMethod: true,
  grandTotalPaise: true,
  riderPayPaise: true,
  tripMeters: true,
  dropLat: true,
  dropLng: true,
  dropSnapshot: true,
  studentNote: true,
  prepMin: true,
  acceptedAt: true,
  readyAt: true,
  riderAssignedAt: true,
  riderAtShopAt: true,
  pickedAt: true,
  arrivedAt: true,
  unreachableAt: true,
  items: { select: { name: true, qty: true } },
  shop: { select: { name: true, addressText: true, lat: true, lng: true } },
  student: { select: { name: true } },
  deliveryCheck: { select: { otpTries: true } },
  _count: { select: { events: { where: { event: 'call_student' } } } },
} satisfies Prisma.OrderSelect;

/** Orders taken away from the rider before pick up in the last 15 minutes (cancelled). */
const NOTICE_MIN = 15;

type OfferRow = Prisma.DispatchOfferGetPayload<{ select: typeof OFFER }>;
type ActiveRow = Prisma.OrderGetPayload<{ select: typeof ACTIVE_ORDER }>;
type Drop = { line?: string; landmark?: string; riderNote?: string };

/** Minutes until the food should be ready (0 once the shop marked it Ready). */
function readyInMin(o: { readyAt: Date | null; acceptedAt: Date | null; prepMin: number | null }, now: Date): number | null {
  if (o.readyAt) return 0;
  if (!o.acceptedAt || !o.prepMin) return null;
  return Math.max(0, Math.ceil((o.acceptedAt.getTime() + o.prepMin * 60_000 - now.getTime()) / 60_000));
}

const itemCount = (items: { qty: number }[]) => items.reduce((n, i) => n + i.qty, 0);
const dropArea = (o: { dropLat: number | null; dropLng: number | null }, areas: DispatchArea[]) =>
  o.dropLat != null && o.dropLng != null ? (areaOf({ lat: o.dropLat, lng: o.dropLng }, areas)?.name ?? null) : null;

@Injectable()
export class RiderWorkService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * What the rider should see right now: an open offer (if any) and the orders they carry.
   * The app asks every few seconds while Available or on an order (push comes in Phase R5).
   */
  async work(userId: string) {
    const now = new Date();
    const [offer, orders, cancelled, areas] = await Promise.all([
      this.prisma.dispatchOffer.findFirst({
        where: { riderId: userId, response: 'pending', expiresAt: { gt: now } },
        select: OFFER,
      }),
      this.prisma.order.findMany({
        where: { riderId: userId, status: { in: [...RIDER_ACTIVE] } },
        orderBy: { riderAssignedAt: 'asc' },
        select: ACTIVE_ORDER,
      }),
      this.prisma.order.findMany({
        where: {
          riderId: userId,
          status: 'cancelled',
          pickedAt: null,
          closedAt: { gte: new Date(now.getTime() - NOTICE_MIN * 60_000) },
        },
        orderBy: { closedAt: 'desc' },
        select: { id: true, orderNo: true, cancelReason: true, closedAt: true, shop: { select: { name: true } } },
      }),
      activeAreas(this.prisma),
    ]);
    return {
      serverTime: now,
      offer: offer ? offerView(offer, areas, now) : null,
      orders: orders.map((o) => activeView(o, areas, now)),
      // "Order cancelled: don't go to the shop" (shown on Home until the rider closes it).
      cancelled: cancelled.map((c) => ({ id: c.id, orderNo: c.orderNo, shopName: c.shop.name, reason: c.cancelReason, at: c.closedAt })),
    };
  }

  /** Accept: the order becomes the rider's. Only one rider can ever win (compare and set). */
  async accept(userId: string, offerId: string) {
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const offer = await tx.dispatchOffer.findFirst({ where: { id: offerId, riderId: userId } });
      if (!offer) throw new NotFoundException('Offer not found');
      if (offer.response !== 'pending' || offer.expiresAt <= now) {
        throw new ConflictException('This offer has ended. Stay Available for the next one');
      }
      const answered = await tx.dispatchOffer.updateMany({
        where: { id: offerId, response: 'pending' },
        data: { response: 'accepted', respondedAt: now },
      });
      if (answered.count !== 1) throw new ConflictException('This offer has ended. Stay Available for the next one');

      const assigned = await tx.order.updateMany({
        where: { id: offer.orderId, riderId: null, status: { in: [...NEEDS_RIDER] } },
        data: { riderId: userId, riderAssignedAt: now, riderPayPaise: offer.payPaise },
      });
      if (assigned.count !== 1) throw new ConflictException('This order is no longer available');

      await tx.orderEvent.create({
        data: {
          orderId: offer.orderId,
          event: 'rider_assigned',
          actorType: 'rider',
          actorId: userId,
          data: { offerId, payPaise: offer.payPaise },
        },
      });
    });
    return this.work(userId);
  }

  /** Skip: no penalty (doc 03 R-OFFER-01). The order goes to the next rider. */
  async skip(userId: string, offerId: string) {
    await this.prisma.dispatchOffer.updateMany({
      where: { id: offerId, riderId: userId, response: 'pending' },
      data: { response: 'skipped', respondedAt: new Date() },
    });
    return this.work(userId);
  }

  /** The "Heading to" choices. */
  async areas() {
    return (await activeAreas(this.prisma)).map((a) => ({ id: a.id, name: a.name, lat: a.center.lat, lng: a.center.lng, radiusM: a.radiusM }));
  }
}

function offerView(o: OfferRow, areas: DispatchArea[], now: Date) {
  const order = o.order;
  const drop = order.dropSnapshot as Drop;
  // The pay is fixed when the offer is made; the breakdown shows how it adds up.
  const pay = riderPay({ tripMeters: order.tripMeters ?? 0, at: o.offeredAt });
  return {
    id: o.id,
    expiresAt: o.expiresAt,
    secondsLeft: Math.max(0, Math.ceil((o.expiresAt.getTime() - now.getTime()) / 1000)),
    pay: { totalPaise: o.payPaise, basePaise: pay.base, extraKm: pay.extraKm, extraKmPaise: pay.extraKmPay, bonusPaise: pay.bonus },
    routeMatch: o.routeMatch,
    routeArea: o.routeMatch ? (o.rider.headingArea?.name ?? null) : null,
    cashToCollectPaise: order.paymentMethod === 'cod' ? order.grandTotalPaise : 0,
    itemCount: itemCount(order.items),
    readyInMin: readyInMin(order, now),
    // Map points for the offer's little route map.
    shop: { name: order.shop.name, addressText: order.shop.addressText, riderMeters: o.riderMeters, lat: order.shop.lat, lng: order.shop.lng },
    drop: { line: drop.line ?? '', area: dropArea(order, areas), tripMeters: order.tripMeters, lat: order.dropLat, lng: order.dropLng },
  };
}

function activeView(o: ActiveRow, areas: DispatchArea[], now: Date) {
  const drop = o.dropSnapshot as Drop;
  const status = o.status as 'accepted' | 'ready' | 'picked_up';
  const picked = status === 'picked_up';
  return {
    id: o.id,
    orderNo: o.orderNo,
    status,
    step: riderStep({ status, riderAtShopAt: o.riderAtShopAt, arrivedAt: o.arrivedAt }),
    payPaise: o.riderPayPaise,
    cashToCollectPaise: o.paymentMethod === 'cod' ? o.grandTotalPaise : 0,
    itemCount: itemCount(o.items),
    items: o.items,
    readyInMin: readyInMin(o, now),
    readyAt: o.readyAt,
    shop: o.shop,
    drop: {
      line: drop.line ?? '',
      area: dropArea(o, areas),
      tripMeters: o.tripMeters,
      lat: o.dropLat,
      lng: o.dropLng,
      // Landmark, notes and the student's name only once the rider has the food (screen 7).
      landmark: picked ? (drop.landmark ?? null) : null,
      riderNote: picked ? (drop.riderNote ?? null) : null,
      studentNote: picked ? o.studentNote : null,
    },
    studentFirstName: picked ? (o.student.name?.split(' ')[0] ?? 'Student') : null,
    arrivedAt: o.arrivedAt,
    otpTriesLeft: RIDER_RULES.otpMaxTries - (o.deliveryCheck?.otpTries ?? 0),
    // "Student not reachable": when the 10-minute wait ends, and calls made from the app.
    unreachableAt: o.unreachableAt,
    waitUntil: o.unreachableAt ? new Date(o.unreachableAt.getTime() + RIDER_RULES.unreachableWaitSec * 1000) : null,
    studentCalls: o._count.events,
  };
}
