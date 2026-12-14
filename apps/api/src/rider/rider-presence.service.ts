import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const SILENT_MIN = 10; // doc 03 R-STATE-02 [Proposal]: no location for 10 minutes -> Offline
const CHECK_EVERY_MS = 60_000;

/**
 * Background check every minute: an Available rider whose phone has sent no location for
 * 10 minutes (app closed, phone off, no network) is set to Offline, so no offers go to them.
 * The notification to the rider comes with push alerts (Phase R5).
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
      where: { state: 'available', OR: [{ lastSeenAt: null }, { lastSeenAt: { lt: cutoff } }] },
      data: { state: 'offline' },
    });
    if (silent.count) this.log.warn(`${silent.count} rider(s) set to Offline: no location for ${SILENT_MIN} minutes`);
  }
}
