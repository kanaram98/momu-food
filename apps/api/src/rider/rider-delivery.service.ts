import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  distanceMeters,
  formatDistance,
  RIDER_RULES,
  type LatLng,
  type RiderAtPlaceInput,
  type RiderCallInput,
  type RiderCancelInput,
  type RiderDeliverInput,
  type RiderProblemInput,
} from '@momu/shared';
import { sameHash } from '../common/hash';
import { deliveryCodeHash } from '../orders/delivery-code';
import { OrderStatusService } from '../orders/order-status.service';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../push/push.service';
import { NEEDS_RIDER, RIDER_ACTIVE } from './rider-data';
import { RiderWorkService } from './rider-work.service';

const CANCEL_TEXT: Record<RiderCancelInput['reason'], string> = {
  bike_problem: 'Bike problem',
  emergency: 'Emergency',
  other: 'Other reason',
};
const PROBLEM_TEXT: Record<RiderProblemInput['kind'], string> = {
  shop_closed: 'Shop is closed',
  food_late: 'Food not ready after a long wait',
  wrong_packet: 'Wrong packet',
  other: 'Other problem',
};

/**
 * The delivery steps (doc 03 section 5.4, prototypes Rider-ToShop … Rider-NotReachable):
 * Arrived at shop (GPS) -> Picked up (after the shop marked Ready) -> Arrived at the pin (GPS)
 * -> Delivered (4-digit code + GPS; cash orders: cash collected first).
 * Each step is checked here, so a step can never be skipped by changing the app.
 * Every step returns the rider's work (offer + orders) so the app updates at once.
 */
@Injectable()
export class RiderDeliveryService {
  private readonly log = new Logger('Delivery');

  constructor(
    private readonly prisma: PrismaService,
    private readonly status: OrderStatusService,
    private readonly work: RiderWorkService,
    private readonly push: PushService,
  ) {}

  /** The rider's own active order, or 404. */
  private async mine(userId: string, id: string) {
    const o = await this.prisma.order.findFirst({
      where: { id, riderId: userId, status: { in: [...RIDER_ACTIVE] } },
      select: {
        id: true,
        orderNo: true,
        status: true,
        paymentMethod: true,
        deliveryOtpHash: true,
        dropLat: true,
        dropLng: true,
        riderAtShopAt: true,
        arrivedAt: true,
        unreachableAt: true,
        shop: { select: { phone: true, lat: true, lng: true } },
        student: { select: { phone: true } },
        rider: { select: { code: true } },
      },
    });
    if (!o) throw new NotFoundException('This order is not with you any more. Go back to Home');
    return o;
  }

  /** GPS check: the rider must be within 200 m (delivery_gps_radius_m [Approved]). */
  private near(where: LatLng, target: { lat: number | null; lng: number | null }, place: string) {
    if (target.lat == null || target.lng == null) return null; // no map point: nothing to check
    const m = distanceMeters(where, { lat: target.lat, lng: target.lng });
    if (m > RIDER_RULES.gpsRadiusM) {
      throw new ConflictException(`You are ${formatDistance(m)} from ${place}. Move closer (within ${RIDER_RULES.gpsRadiusM} m) and try again`);
    }
    return m;
  }

  private event(orderId: string, userId: string, event: string, data: Record<string, string | number | boolean | null> = {}) {
    return this.prisma.orderEvent.create({ data: { orderId, event, actorType: 'rider', actorId: userId, data } });
  }

  private seen(userId: string, where: LatLng) {
    return this.prisma.rider.update({ where: { userId }, data: { lastLat: where.lat, lastLng: where.lng, lastSeenAt: new Date() } });
  }

  /** Step 1: "Arrived at shop" (GPS within 200 m of the shop). */
  async arrivedShop(userId: string, id: string, input: RiderAtPlaceInput) {
    const o = await this.mine(userId, id);
    if (o.status === 'picked_up') throw new ConflictException('You have already picked up this order');
    if (!o.riderAtShopAt) {
      const m = this.near(input.location, o.shop, 'the shop');
      await this.prisma.order.update({ where: { id }, data: { riderAtShopAt: new Date() } });
      await Promise.all([this.event(id, userId, 'rider_at_shop', { distanceM: m }), this.seen(userId, input.location)]);
    }
    return this.work.work(userId);
  }

  /** Step 2: "Picked up" — only after the shop marked the food Ready. */
  async pickedUp(userId: string, id: string) {
    const o = await this.mine(userId, id);
    if (o.status === 'picked_up') return this.work.work(userId);
    if (!o.riderAtShopAt) throw new ConflictException('Tap “Arrived at shop” first');
    if (o.status !== 'ready') throw new ConflictException('Wait until the shop marks the food Ready');
    await this.status.change({ orderId: id, riderId: userId, to: 'picked_up', actor: 'rider', actorId: userId });
    return this.work.work(userId);
  }

  /** Step 3: "Arrived at the pin" (GPS within 200 m of the student's pin). */
  async arrived(userId: string, id: string, input: RiderAtPlaceInput) {
    const o = await this.mine(userId, id);
    if (o.status !== 'picked_up') throw new ConflictException('Pick up the food first');
    if (!o.arrivedAt) {
      const m = this.near(input.location, { lat: o.dropLat, lng: o.dropLng }, 'the delivery point');
      await this.prisma.order.update({ where: { id }, data: { arrivedAt: new Date() } });
      await Promise.all([this.event(id, userId, 'rider_arrived', { distanceM: m }), this.seen(userId, input.location)]);
      void this.push.toStudent(id, 'Your rider is here', 'Meet the rider at your pin with your delivery code');
    }
    return this.work.work(userId);
  }

  /**
   * Call shop / Call student (doc 03 R-ORD-03): numbers only during an active order, the
   * student's only after pick up. Every call is logged (the "not reachable" rule counts them).
   */
  async call(userId: string, id: string, input: RiderCallInput) {
    const o = await this.mine(userId, id);
    if (input.to === 'student' && o.status !== 'picked_up') {
      throw new ConflictException('You can call the student after you pick up the food');
    }
    await this.event(id, userId, input.to === 'shop' ? 'call_shop' : 'call_student');
    return { phone: input.to === 'shop' ? o.shop.phone : o.student.phone };
  }

  /**
   * Step 4: "Delivered" (doc 03 R-ORD-04/05): cash collected first (cash orders), GPS within
   * 200 m of the pin, and the student's 4-digit code. 5 wrong codes: "Call Momu".
   */
  async deliver(userId: string, id: string, input: RiderDeliverInput) {
    const o = await this.mine(userId, id);
    if (o.status !== 'picked_up') throw new ConflictException('Pick up the food first');
    if (!o.arrivedAt) throw new ConflictException('Tap “Arrived at the pin” first');
    const cod = o.paymentMethod === 'cod';
    if (cod && !input.cashCollected) throw new BadRequestException('Collect the cash first, then tick “I got the cash”');

    const check = await this.prisma.deliveryCheck.upsert({ where: { orderId: id }, create: { orderId: id }, update: {} });
    if (check.otpTries >= RIDER_RULES.otpMaxTries) {
      throw new ConflictException(`Wrong code ${RIDER_RULES.otpMaxTries} times. Call Momu from SOS to finish this delivery`);
    }
    const m = this.near(input.location, { lat: o.dropLat, lng: o.dropLng }, 'the delivery point');

    if (!sameHash(deliveryCodeHash(o.orderNo, input.code), o.deliveryOtpHash)) {
      const after = await this.prisma.deliveryCheck.update({ where: { orderId: id }, data: { otpTries: { increment: 1 } } });
      await this.event(id, userId, 'wrong_code', { tries: after.otpTries });
      const left = RIDER_RULES.otpMaxTries - after.otpTries;
      throw new BadRequestException(
        left > 0
          ? `Wrong code. Ask the student again. ${left} ${left === 1 ? 'try' : 'tries'} left`
          : `Wrong code ${RIDER_RULES.otpMaxTries} times. Call Momu from SOS to finish this delivery`,
      );
    }

    await this.status.change({
      orderId: id,
      riderId: userId,
      to: 'delivered',
      actor: 'rider',
      actorId: userId,
      set: cod ? { paymentStatus: 'cod_collected' } : {},
      data: { distanceM: m, cashCollected: cod },
    });
    await Promise.all([
      this.prisma.deliveryCheck.update({
        where: { orderId: id },
        data: { otpOk: true, riderLat: input.location.lat, riderLng: input.location.lng, distanceM: m },
      }),
      this.seen(userId, input.location),
    ]);
    return this.work.work(userId);
  }

  /** "Can't reach the student?": starts the 10-minute wait (doc 03 R-ORD-06). */
  async unreachable(userId: string, id: string) {
    const o = await this.mine(userId, id);
    if (o.status !== 'picked_up' || !o.arrivedAt) throw new ConflictException('Tap “Arrived at the pin” first');
    if (!o.unreachableAt) {
      await this.prisma.order.update({ where: { id }, data: { unreachableAt: new Date() } });
      await this.event(id, userId, 'unreachable_start');
    }
    return this.work.work(userId);
  }

  /**
   * "Mark Undelivered" after 10 minutes and at least 2 calls (doc 03 R-ORD-06). The rider
   * keeps the food and is paid for the trip [Proposal]. The photo at the spot comes with
   * photo upload (like the shop's packing photo).
   */
  async undelivered(userId: string, id: string, input: RiderAtPlaceInput) {
    const o = await this.mine(userId, id);
    if (o.status !== 'picked_up' || !o.arrivedAt) throw new ConflictException('Tap “Arrived at the pin” first');
    if (!o.unreachableAt) throw new ConflictException('Tap “Can’t reach the student?” first');
    const waitUntil = o.unreachableAt.getTime() + RIDER_RULES.unreachableWaitSec * 1000;
    if (Date.now() < waitUntil) {
      const min = Math.ceil((waitUntil - Date.now()) / 60_000);
      throw new ConflictException(`Wait ${min} more minute${min === 1 ? '' : 's'} at the spot`);
    }
    const calls = await this.prisma.orderEvent.count({ where: { orderId: id, event: 'call_student' } });
    if (calls < RIDER_RULES.callsBeforeUndelivered) {
      throw new ConflictException(`Call the student at least ${RIDER_RULES.callsBeforeUndelivered} times from the app first`);
    }
    const m = this.near(input.location, { lat: o.dropLat, lng: o.dropLng }, 'the delivery point');
    await this.status.change({
      orderId: id,
      riderId: userId,
      to: 'undelivered',
      actor: 'rider',
      actorId: userId,
      set: { cancelledBy: 'rider', cancelReason: 'Student not reachable' },
      data: { distanceM: m, calls },
    });
    await this.seen(userId, input.location);
    return this.work.work(userId);
  }

  /**
   * "Can't do this order?" (doc 03 R-ORD-07): allowed only before pick up. The order goes back
   * to other riders at once; this rider is not offered it again. Counted in the trust score.
   */
  async cancel(userId: string, id: string, input: RiderCancelInput) {
    const o = await this.mine(userId, id);
    if (o.status === 'picked_up') throw new ConflictException('After pick up you can’t cancel. Call Momu from SOS');
    await this.prisma.$transaction(async (tx) => {
      const back = await tx.order.updateMany({
        where: { id, riderId: userId, status: { in: [...NEEDS_RIDER] } },
        data: { riderId: null, riderAssignedAt: null, riderPayPaise: 0, riderAtShopAt: null },
      });
      if (back.count !== 1) throw new ConflictException('This order was just changed. Go back to Home');
      await tx.rider.update({
        where: { userId },
        data: { trustScore: { decrement: RIDER_RULES.cancelTrustPenalty } },
      });
      await tx.orderEvent.create({
        data: { orderId: id, event: 'rider_cancel', actorType: 'rider', actorId: userId, data: { reason: input.reason, note: input.note ?? null } },
      });
    });
    // The trust score never goes below 0.
    await this.prisma.rider.updateMany({ where: { userId, trustScore: { lt: 0 } }, data: { trustScore: 0 } });
    this.log.warn(`${o.orderNo}: rider ${o.rider?.code} gave the order back (${CANCEL_TEXT[input.reason]}${input.note ? `: ${input.note}` : ''})`);
    return this.work.work(userId);
  }

  /**
   * "Problem at the shop?" (doc 03 R-ORD-08). For now it goes to the server log (Render shows
   * it); alerts on the admin screen come with the admin app.
   */
  async problem(userId: string, id: string, input: RiderProblemInput) {
    const o = await this.mine(userId, id);
    await this.event(id, userId, 'problem', { kind: input.kind, note: input.note ?? null });
    this.log.error(`PROBLEM on ${o.orderNo} from rider ${o.rider?.code}: ${PROBLEM_TEXT[input.kind]}${input.note ? `: ${input.note}` : ''}`);
    return { received: true, at: new Date() };
  }
}
