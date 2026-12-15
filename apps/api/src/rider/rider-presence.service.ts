import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { RIDER_RULES } from '@momu/shared';
import { PrismaService } from '../prisma/prisma.service';
import { RIDER_ACTIVE } from './rider-data';

const SILENT_MIN = 10; // doc 03 R-STATE-02 [Proposal]: no location for 10 minutes -> Offline
const CHECK_EVERY_MS = 60_000;

/**
 * Background check every minute:
 * - an Available rider whose phone has sent no location for 10 minutes (app closed, phone
 *   off, no network) is set to Offline, so no offers go to them. Riders carrying a Momu
 *   order are left alone. The notification to the rider comes with push alerts (Phase R5).
 * - "Heading to" older than 60 minutes is cleared (doc 03 R-HEAD-01).
 */
@Injectable()
export class RiderPresenceService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('RiderPresence');
  private timer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.run().catch((e) => this.log.error(e)), CHECK_EVERY_MS);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async run() {
    const cutoff = new Date(Date.now() - SILENT_MIN * 60_000);
    const silent = await this.prisma.rider.updateMany({
      where: {
        state: 'available',
        OR: [{ lastSeenAt: null }, { lastSeenAt: { lt: cutoff } }],
        orders: { none: { status: { in: [...RIDER_ACTIVE] } } },
      },
      data: { state: 'offline' },
    });
    if (silent.count) this.log.warn(`${silent.count} rider(s) set to Offline: no location for ${SILENT_MIN} minutes`);

    await this.prisma.rider.updateMany({
      where: { headingSetAt: { lt: new Date(Date.now() - RIDER_RULES.headingExpiryMin * 60_000) } },
      data: { headingAreaId: null, headingSetAt: null },
    });
  }
}
