import { Injectable } from '@nestjs/common';
import {
  BIG_APP_COMMISSION_BP,
  commissionOn,
  startOfIndiaDay,
  startOfIndiaMonth,
  startOfIndiaWeek,
  type EarningsPeriod,
} from '@momu/shared';
import { PrismaService } from '../prisma/prisma.service';
import { ACCT, LedgerService } from '../ledger/ledger.service';
import { PayoutsService } from './payouts.service';

const PERIOD_START: Record<EarningsPeriod, (now: Date) => Date> = {
  today: startOfIndiaDay,
  week: startOfIndiaWeek,
  month: startOfIndiaMonth,
};

/**
 * The shop owner's Earnings screen (doc 02 P-MONEY-01 to 04). Orders delivered in the period, what
 * the shop keeps from each, refunds the shop paid for, cancel fees it received, what Momu owes it
 * now (its ledger balance) and its payouts.
 */
@Injectable()
export class ShopEarningsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly payouts: PayoutsService,
  ) {}

  async forShop(shopId: string, period: EarningsPeriod) {
    const from = PERIOD_START[period](new Date());
    const [orders, moves, owedBalance, payouts] = await Promise.all([
      this.prisma.order.findMany({
        where: { shopId, status: 'delivered', deliveredAt: { gte: from } },
        orderBy: { deliveredAt: 'desc' },
        select: {
          id: true,
          orderNo: true,
          deliveredAt: true,
          itemsPaise: true,
          packagingPaise: true,
          commissionBp: true,
          commissionPaise: true,
          gstOnCommissionPaise: true,
          riderId: true,
          riderPayPaise: true,
        },
      }),
      // Refunds the shop paid for, and cancel fees it received, in the period.
      this.prisma.ledgerEntry.findMany({
        where: {
          createdAt: { gte: from },
          account: { ownerType: 'shop', ownerId: shopId, kind: 'payable' },
          transaction: { type: { in: ['refund', 'cancel_fee'] } },
        },
        select: { amountPaise: true, transaction: { select: { type: true, orderId: true } } },
      }),
      this.ledger.balance(ACCT.shopPayable(shopId)),
      this.payouts.forShop(shopId),
    ]);

    const refundByOrder = new Map<string, number>();
    let refunds = 0;
    let cancelFees = 0;
    for (const m of moves) {
      if (m.transaction.type === 'refund') {
        refunds += m.amountPaise;
        const id = m.transaction.orderId;
        if (id) refundByOrder.set(id, (refundByOrder.get(id) ?? 0) + m.amountPaise);
      } else cancelFees += -m.amountPaise;
    }

    const lines = orders.map((o) => {
      const refund = refundByOrder.get(o.id) ?? 0;
      // The shop delivered it itself: it gets the delivery pay (doc 02 P-ORD-10 [Proposal]).
      const deliveryPay = o.riderId ? 0 : o.riderPayPaise;
      return {
        id: o.id,
        orderNo: o.orderNo,
        deliveredAt: o.deliveredAt,
        foodPaise: o.itemsPaise,
        packagingPaise: o.packagingPaise,
        commissionPercent: o.commissionBp / 100,
        commissionPaise: o.commissionPaise,
        gstOnCommissionPaise: o.gstOnCommissionPaise,
        refundPaise: refund,
        deliveryPayPaise: deliveryPay,
        shopSharePaise: o.itemsPaise + o.packagingPaise - o.commissionPaise - o.gstOnCommissionPaise - refund + deliveryPay,
      };
    });
    const sum = (f: (l: (typeof lines)[number]) => number) => lines.reduce((s, l) => s + f(l), 0);
    const sales = sum((l) => l.foodPaise + l.packagingPaise);
    const commission = sum((l) => l.commissionPaise);
    const gstOnCommission = sum((l) => l.gstOnCommissionPaise);
    const deliveryPay = sum((l) => l.deliveryPayPaise);
    const keep = sales - commission - gstOnCommission + deliveryPay;

    // What the same orders would have cost on a typical big delivery app (an estimate, P-MONEY-04).
    const food = sum((l) => l.foodPaise);
    const big = commissionOn(food, BIG_APP_COMMISSION_BP);

    return {
      period,
      from,
      summary: {
        orders: lines.length,
        salesPaise: sales,
        commissionPaise: commission,
        gstOnCommissionPaise: gstOnCommission,
        deliveryPayPaise: deliveryPay,
        refundsPaise: refunds,
        cancelFeesPaise: cancelFees,
        netPaise: keep - refunds + cancelFees,
      },
      savings: {
        momuPaise: commission + gstOnCommission,
        bigAppPaise: big.commission + big.gst,
        bigAppPercent: BIG_APP_COMMISSION_BP / 100,
      },
      /** What Momu owes the shop right now (below zero: the shop owes Momu). */
      owedPaise: -owedBalance,
      payouts,
      orders: lines,
    };
  }
}
