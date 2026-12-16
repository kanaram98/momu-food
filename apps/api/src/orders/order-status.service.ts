import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { canMoveOrder, isFinished, type OrderActor } from '@momu/shared';
import type { OrderStatus, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../push/push.service';
import { WalletService } from '../wallet/wallet.service';
import { LedgerService } from '../ledger/ledger.service';

interface StatusChange {
  orderId: string;
  to: OrderStatus;
  actor: OrderActor;
  actorId?: string;
  /** Limit the change to one shop's orders (the shop app can't touch other shops' orders). */
  shopId?: string;
  /** Limit the change to one rider's orders (a rider can only move orders they carry). */
  riderId?: string;
  /** Extra columns to set together with the status, e.g. prepMin or cancelReason. */
  set?: Prisma.OrderUpdateManyMutationInput;
  data?: Prisma.InputJsonObject;
}

/** Which timestamp column each status fills in (doc 05: "one per step"). */
const STEP_TIME: Partial<Record<OrderStatus, 'acceptedAt' | 'readyAt' | 'pickedAt' | 'deliveredAt'>> = {
  accepted: 'acceptedAt',
  ready: 'readyAt',
  picked_up: 'pickedAt',
  delivered: 'deliveredAt',
};

/** The student's push alert for each step (doc 01 S-NOTIF-01). */
const STUDENT_ALERT: Partial<Record<OrderStatus, [string, string]>> = {
  accepted: ['Order accepted', 'The shop is cooking your food'],
  ready: ['Food is packed', 'Waiting for the rider to pick it up'],
  picked_up: ['On the way', 'Your rider has the food'],
  delivered: ['Delivered', 'Enjoy your food!'],
  rejected: ['Order not accepted', 'The shop couldn’t take your order. You pay nothing'],
  expired: ['Order not accepted', 'The shop didn’t answer in time. You pay nothing'],
};

/**
 * The only place that changes an order's status.
 * - Checks the change is allowed (doc 05 section 5, rules in @momu/shared).
 * - Changes it only if the status is still what we read ("compare and set"), so two
 *   taps or two people at once can never both win.
 * - Writes the timeline row (order_events) in the same transaction.
 * - Settles the student's money for the new status in the same transaction (dues and credit
 *   given back, refusal fee, late credit: WalletService.afterStatus).
 */
@Injectable()
export class OrderStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly wallet: WalletService,
    private readonly ledger: LedgerService,
  ) {}

  async change(c: StatusChange) {
    const result = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: c.orderId, ...(c.shopId ? { shopId: c.shopId } : {}), ...(c.riderId ? { riderId: c.riderId } : {}) },
        select: { status: true },
      });
      if (!order) throw new NotFoundException('Order not found');

      const from = order.status;
      if (!canMoveOrder(from, c.to, c.actor)) {
        throw new ConflictException(`This order is ${from.replace('_', ' ')}; it can't be changed to ${c.to.replace('_', ' ')}`);
      }

      const now = new Date();
      const stepTime = STEP_TIME[c.to];
      const updated = await tx.order.updateMany({
        where: { id: c.orderId, status: from }, // only if nobody changed it meanwhile
        data: {
          ...c.set,
          status: c.to,
          ...(stepTime ? { [stepTime]: now } : {}),
          ...(isFinished(c.to) ? { closedAt: now } : {}),
        },
      });
      if (updated.count !== 1) throw new ConflictException('This order was just changed. Refresh and try again');

      await tx.orderEvent.create({
        data: {
          orderId: c.orderId,
          fromStatus: from,
          toStatus: c.to,
          event: 'status',
          actorType: c.actor,
          actorId: c.actorId,
          data: c.data ?? {},
        },
      });
      const moneyAlert = await this.wallet.afterStatus(tx, c.orderId, c.to);
      // Delivered: share out the money in the ledger, in this same transaction (doc 05 section 6).
      if (c.to === 'delivered') await this.ledger.settleDelivered(tx, c.orderId);
      return { from, to: c.to, moneyAlert };
    });
    // Alerts go out after the change is saved, and never for the student's own action.
    const alert = STUDENT_ALERT[c.to];
    if (alert && c.actor !== 'student') void this.push.toStudent(c.orderId, alert[0], alert[1]);
    else if (c.to === 'cancelled' && c.actor !== 'student') void this.push.toStudent(c.orderId, 'Order cancelled', 'Open the app to see why');
    const { moneyAlert, ...change } = result;
    if (moneyAlert) void this.push.toStudent(c.orderId, moneyAlert[0], moneyAlert[1]);
    return change;
  }
}
