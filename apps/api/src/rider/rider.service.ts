import { ConflictException, ForbiddenException, HttpException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  RIDER_RULES,
  startOfIndiaDay,
  type RiderHeadingInput,
  type RiderLocationInput,
  type RiderSosInput,
  type RiderStateInput,
} from '@momu/shared';
import { PrismaService } from '../prisma/prisma.service';
import { riderAppInfo } from './rider-app';
import { cashHeld, headingActive, RIDER_ACTIVE } from './rider-data';

@Injectable()
export class RiderService {
  private readonly log = new Logger('Rider');

  constructor(private readonly prisma: PrismaService) {}

  private async rider(userId: string) {
    const rider = await this.prisma.rider.findUnique({ where: { userId } });
    if (!rider) throw new ForbiddenException('Not registered with Momu. Call Momu to join as a rider');
    return rider;
  }

  /** The rider's own profile, state and today's numbers (Home, Profile and Setup screens). */
  async me(userId: string, appVersion?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        phone: true,
        rider: {
          select: {
            code: true,
            state: true,
            paused: true,
            pauseReason: true,
            kycStatus: true,
            bikeNo: true,
            upiId: true,
            emergencyPhone: true,
            cashLimitPaise: true,
            lastSeenAt: true,
            headingSetAt: true,
            headingArea: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!user?.rider) throw new ForbiddenException('Not registered with Momu. Call Momu to join as a rider');

    // Today's finished orders and pay: delivered, and undelivered (student not reachable: the
    // rider is still paid for the trip [Proposal]). Cash held counts every cash-on-delivery
    // order the rider collected; daily netting (Phase R4) will subtract what was settled.
    const [today, cash] = await Promise.all([
      this.prisma.order.aggregate({
        where: { riderId: userId, status: { in: ['delivered', 'undelivered'] }, closedAt: { gte: startOfIndiaDay() } },
        _count: true,
        _sum: { riderPayPaise: true },
      }),
      cashHeld(this.prisma, [userId]),
    ]);

    const app = riderAppInfo(appVersion);
    const { rider, ...person } = user;
    const { headingSetAt, headingArea, ...details } = rider;
    return {
      ...person,
      ...details,
      // "Heading to", or null (it clears itself after 60 minutes, doc 03 R-HEAD-01).
      heading:
        headingArea && headingSetAt && headingActive(headingSetAt)
          ? {
              areaId: headingArea.id,
              name: headingArea.name,
              until: new Date(headingSetAt.getTime() + RIDER_RULES.headingExpiryMin * 60_000),
            }
          : null,
      // Doc 03 R-AUTH-02 / R-STATE-01: verified documents and not paused.
      canGoAvailable: rider.kycStatus === 'verified' && !rider.paused && !app.updateRequired,
      /** App updates (R-APP-01): this app's version, the minimum and where to download the newest. */
      app,
      today: { orders: today._count, earningsPaise: today._sum.riderPayPaise ?? 0 },
      cashHeldPaise: cash.get(userId) ?? 0,
    };
  }

  /** The big Available / Busy / Offline switch on Home. */
  async setState(userId: string, input: RiderStateInput, appVersion?: string) {
    const rider = await this.rider(userId);
    if (input.state === 'available') {
      if (riderAppInfo(appVersion).updateRequired) {
        throw new HttpException('This Momu Rider app is too old. Update it to go Available', 426); // 426 Upgrade Required
      }
      if (rider.kycStatus !== 'verified') {
        throw new ConflictException('Momu is still checking your documents. You can go Available once they are verified');
      }
      if (rider.paused) {
        throw new ConflictException(rider.pauseReason ?? 'Your account is paused. Call Momu');
      }
    }
    const now = new Date();
    await this.prisma.rider.update({
      where: { userId },
      data: {
        state: input.state,
        ...(input.location ? { lastLat: input.location.lat, lastLng: input.location.lng, lastSeenAt: now } : {}),
      },
    });
    return this.me(userId, appVersion);
  }

  /**
   * Location from the phone. Kept only while Available or on a Momu order (doc 03 R-LOC-01:
   * never while Busy or Offline with no Momu order).
   */
  async saveLocation(userId: string, input: RiderLocationInput) {
    const rider = await this.rider(userId);
    if (rider.state !== 'available') {
      const onOrder = await this.prisma.order.count({ where: { riderId: userId, status: { in: [...RIDER_ACTIVE] } } });
      if (!onOrder) return { saved: false };
    }
    await this.prisma.rider.update({
      where: { userId },
      data: { lastLat: input.lat, lastLng: input.lng, lastSeenAt: new Date() },
    });
    return { saved: true };
  }

  /** Set or clear "Heading to" (doc 03 R-HEAD-01). */
  async setHeading(userId: string, input: RiderHeadingInput, appVersion?: string) {
    await this.rider(userId);
    if (input.areaId) {
      const area = await this.prisma.area.findFirst({ where: { id: input.areaId, active: true } });
      if (!area) throw new NotFoundException('This area is no longer on the list');
    }
    await this.prisma.rider.update({
      where: { userId },
      data: { headingAreaId: input.areaId, headingSetAt: input.areaId ? new Date() : null },
    });
    return this.me(userId, appVersion);
  }

  /**
   * Accident or problem report. For now it is written to the server log (Render shows it);
   * alerts on the admin screen come with the admin app.
   */
  async sos(userId: string, input: RiderSosInput) {
    const rider = await this.rider(userId);
    const where = input.location ?? (rider.lastLat != null && rider.lastLng != null ? { lat: rider.lastLat, lng: rider.lastLng } : null);
    if (input.location) {
      await this.prisma.rider.update({
        where: { userId },
        data: { lastLat: input.location.lat, lastLng: input.location.lng },
      });
    }
    const at = new Date();
    this.log.error(
      `${input.kind.toUpperCase()} reported by rider ${rider.code}` +
        (where ? ` at ${where.lat.toFixed(5)},${where.lng.toFixed(5)}` : ' (no location)') +
        (input.note ? `: ${input.note}` : ''),
    );
    return { received: true, at, locationSent: !!where };
  }
}
