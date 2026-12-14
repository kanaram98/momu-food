import { ConflictException, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import type { RiderLocationInput, RiderSosInput, RiderStateInput } from '@momu/shared';
import { PrismaService } from '../prisma/prisma.service';

/** Start of today in India (UTC+5:30), as a Date. */
function startOfIndiaDay(now = new Date()): Date {
  const IST_MS = 330 * 60_000;
  const india = new Date(now.getTime() + IST_MS);
  india.setUTCHours(0, 0, 0, 0);
  return new Date(india.getTime() - IST_MS);
}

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
  async me(userId: string) {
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
          },
        },
      },
    });
    if (!user?.rider) throw new ForbiddenException('Not registered with Momu. Call Momu to join as a rider');

    // Today's delivered orders and pay. Cash held counts every cash-on-delivery order the
    // rider collected; daily netting (Phase R4) will subtract what was settled.
    const [today, cash] = await Promise.all([
      this.prisma.order.aggregate({
        where: { riderId: userId, status: 'delivered', deliveredAt: { gte: startOfIndiaDay() } },
        _count: true,
        _sum: { riderPayPaise: true },
      }),
      this.prisma.order.aggregate({
        where: { riderId: userId, status: 'delivered', paymentMethod: 'cod' },
        _sum: { grandTotalPaise: true },
      }),
    ]);

    const { rider, ...person } = user;
    return {
      ...person,
      ...rider,
      // Doc 03 R-AUTH-02 / R-STATE-01: verified documents and not paused.
      canGoAvailable: rider.kycStatus === 'verified' && !rider.paused,
      today: { orders: today._count, earningsPaise: today._sum.riderPayPaise ?? 0 },
      cashHeldPaise: cash._sum.grandTotalPaise ?? 0,
    };
  }

  /** The big Available / Busy / Offline switch on Home. */
  async setState(userId: string, input: RiderStateInput) {
    const rider = await this.rider(userId);
    if (input.state === 'available') {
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
    return this.me(userId);
  }

  /**
   * Location from the phone. Kept only while Available (doc 03 section 10: never while Busy
   * or Offline). Riders on a Momu order will also send it (Phase R3).
   */
  async saveLocation(userId: string, input: RiderLocationInput) {
    const rider = await this.rider(userId);
    if (rider.state !== 'available') return { saved: false };
    await this.prisma.rider.update({
      where: { userId },
      data: { lastLat: input.lat, lastLng: input.lng, lastSeenAt: new Date() },
    });
    return { saved: true };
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
