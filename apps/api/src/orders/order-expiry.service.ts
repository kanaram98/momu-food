import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ORDER_RULES, withinHours } from '@momu/shared';
import { PrismaService } from '../prisma/prisma.service';
import { OrderStatusService } from './order-status.service';

const NO_ANSWER_MIN = 3; // doc 05 section 5: placed -> expired after 3 minutes
const CHECK_EVERY_MS = 20_000;
const MISSES_TO_CLOSE = 3; // Shop-Status screen: 3 unanswered orders in a row close the shop

/**
 * Background check every 20 seconds: orders the shop didn't answer in 3 minutes expire
 * (the student isn't left waiting), and a shop that missed 3 in a row is set to Closed.
 * It also cancels orders whose item change the student didn't answer in 3 minutes (doc 01
 * S-ORD-05) and closes shops at their closing time (doc 02 P-SHOP-03).
 * Later this moves to the job queue (BullMQ) from doc 06.
 */
@Injectable()
export class OrderExpiryService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('OrderExpiry');
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly status: OrderStatusService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.run().catch((e) => this.log.error(e)), CHECK_EVERY_MS);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async run() {
    const late = await this.prisma.order.findMany({
      where: { status: 'placed', placedAt: { lt: new Date(Date.now() - NO_ANSWER_MIN * 60_000) } },
      select: { id: true, orderNo: true, shopId: true },
    });
    for (const o of late) {
      try {
        await this.status.change({
          orderId: o.id,
          to: 'expired',
          actor: 'system',
          set: { cancelledBy: 'system', cancelReason: 'Shop did not answer in 3 minutes' },
        });
        this.log.warn(`${o.orderNo} expired: no answer from the shop`);
        await this.closeShopIfMissing(o.shopId);
      } catch {
        // The shop answered at the last second; nothing to do.
      }
    }
    await this.unansweredChanges();
    await this.closeAtClosingTime();
  }

  private async unansweredChanges() {
    const late = await this.prisma.order.findMany({
      where: {
        status: 'accepted',
        changeAskedAt: { lt: new Date(Date.now() - ORDER_RULES.itemChangeAnswerMin * 60_000) },
      },
      select: { id: true, orderNo: true },
    });
    for (const o of late) {
      try {
        await this.status.change({
          orderId: o.id,
          to: 'cancelled',
          actor: 'system',
          set: { cancelledBy: 'system', cancelReason: 'Item out of stock and no answer in 3 minutes', changeAskedAt: null },
        });
        this.log.warn(`${o.orderNo} cancelled: no answer to the item change`);
      } catch {
        // The student answered at the last second.
      }
    }
  }

  /** Open shops with hours set go to Closed once the time is past (they can open again by hand later). */
  private async closeAtClosingTime() {
    const open = await this.prisma.shop.findMany({
      where: { isOpen: true, openTime: { not: null }, closeTime: { not: null } },
      select: { id: true, name: true, openTime: true, closeTime: true },
    });
    const now = new Date();
    const shut = open.filter((s) => !withinHours(s.openTime, s.closeTime, now));
    if (!shut.length) return;
    await this.prisma.shop.updateMany({ where: { id: { in: shut.map((s) => s.id) } }, data: { isOpen: false } });
    for (const s of shut) this.log.log(`${s.name} closed at its closing time`);
  }

  private async closeShopIfMissing(shopId: string) {
    const last = await this.prisma.order.findMany({
      where: { shopId, closedAt: { not: null } },
      orderBy: { closedAt: 'desc' },
      take: MISSES_TO_CLOSE,
      select: { status: true },
    });
    if (last.length === MISSES_TO_CLOSE && last.every((o) => o.status === 'expired')) {
      await this.prisma.shop.update({ where: { id: shopId }, data: { isOpen: false } });
      this.log.warn(`Shop ${shopId} set to Closed after ${MISSES_TO_CLOSE} unanswered orders`);
    }
  }
}
