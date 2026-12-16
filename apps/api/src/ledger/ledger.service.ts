import { Global, Injectable, Module } from '@nestjs/common';
import { riderPay, settleOrder } from '@momu/shared';
import type { LedgerAccountKind, LedgerOwnerType, LedgerTxnType, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Tx = Prisma.TransactionClient;

/** A ledger account: who it belongs to and what kind it is (doc 05 section 6.1). */
export interface Acct {
  owner: LedgerOwnerType;
  id?: string | null;
  kind: LedgerAccountKind;
}

export const ACCT = {
  studentCredit: (id: string): Acct => ({ owner: 'student', id, kind: 'credit_wallet' }),
  studentDues: (id: string): Acct => ({ owner: 'student', id, kind: 'dues' }),
  shopPayable: (id: string): Acct => ({ owner: 'shop', id, kind: 'payable' }),
  riderEarnings: (id: string): Acct => ({ owner: 'rider', id, kind: 'earnings' }),
  riderCash: (id: string): Acct => ({ owner: 'rider', id, kind: 'cash_held' }),
  momuRevenue: { owner: 'momu', kind: 'revenue' } as Acct,
  momuExpense: { owner: 'momu', kind: 'expense' } as Acct,
  gst: { owner: 'gst', kind: 'gst_payable' } as Acct,
  gatewayClearing: { owner: 'gateway', kind: 'clearing' } as Acct,
  /** Momu's own money: cash handed in by riders, and the bank account the owner pays UPI from. */
  cashClearing: { owner: 'cash', kind: 'clearing' } as Acct,
};

export interface TxnHead {
  type: LedgerTxnType;
  orderId?: string;
  complaintId?: string;
  payoutId?: string;
  reversesId?: string;
  note?: string;
  createdBy?: string;
}

/** Who pays a refund, by whose fault it was (doc 05 section 6.3). */
export function refundPayer(fault: string | null | undefined, order: { shopId: string; riderId: string | null }): Acct {
  if (fault === 'shop') return ACCT.shopPayable(order.shopId);
  if (fault === 'rider' && order.riderId) return ACCT.riderEarnings(order.riderId);
  return ACCT.momuExpense;
}

/**
 * The money ledger (doc 05 sections 4.7 and 6). Every rupee that moves is a transaction whose
 * entries add up to zero. Sign rule: money Momu holds is +, money Momu owes is −. So a shop's
 * payable account goes below zero as it earns and back to zero when it is paid.
 *
 * The database itself refuses entries that don't add up, and any change or delete of a ledger
 * row. Every method here takes the caller's transaction, so the money moves together with the
 * order change that caused it, or not at all.
 */
@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  /** The id of an account, made the first time it is used. */
  async account(tx: Tx, a: Acct): Promise<string> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO ledger_accounts (id, owner_type, owner_id, kind)
      VALUES (gen_random_uuid(), ${a.owner}::ledger_owner_type, ${a.id ?? null}::uuid, ${a.kind}::ledger_account_kind)
      ON CONFLICT (owner_type, owner_id, kind) DO UPDATE SET kind = EXCLUDED.kind
      RETURNING id`;
    return rows[0]!.id;
  }

  /** Writes one transaction. Lines of zero are left out; nothing is written if all are zero. */
  async post(tx: Tx, head: TxnHead, lines: [Acct, number][]): Promise<string | null> {
    const real = lines.filter(([, amount]) => amount !== 0);
    if (real.length === 0) return null;
    const off = real.reduce((s, [, amount]) => s + amount, 0);
    if (off !== 0) throw new Error(`Ledger ${head.type} doesn't add up: off by ${off} paise`);
    const ids: string[] = [];
    for (const [a] of real) ids.push(await this.account(tx, a));
    const txn = await tx.ledgerTransaction.create({ data: head, select: { id: true } });
    await tx.ledgerEntry.createMany({
      data: real.map(([, amount], i) => ({ transactionId: txn.id, accountId: ids[i]!, amountPaise: amount })),
    });
    return txn.id;
  }

  /**
   * A delivered order: the money the student paid is shared out to the shop, GST, the rider and
   * Momu. Done once per order (a second call does nothing). Also fixes the order's commission.
   */
  async settleDelivered(tx: Tx, orderId: string) {
    const done = await tx.ledgerTransaction.count({ where: { orderId, type: 'order_settlement' } });
    if (done > 0) return;
    const o = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      select: {
        orderNo: true,
        studentId: true,
        shopId: true,
        riderId: true,
        paymentMethod: true,
        itemsPaise: true,
        packagingPaise: true,
        gstFoodPaise: true,
        deliveryFeePaise: true,
        deliveryGstPaise: true,
        platformFeePaise: true,
        platformGstPaise: true,
        grandTotalPaise: true,
        duesPaise: true,
        creditUsedPaise: true,
        riderPayPaise: true,
        commissionBp: true,
        tripMeters: true,
        deliveredAt: true,
      },
    });
    // Shop delivered it itself (doc 02 P-ORD-10): the rider pay for the trip goes to the shop
    // instead [Proposal]. It is kept on the order, so the shop's earnings can show it.
    const deliveryPay = o.riderId
      ? o.riderPayPaise
      : riderPay({ tripMeters: o.tripMeters ?? 0, at: o.deliveredAt ?? new Date() }).total;
    const s = settleOrder({
      items: o.itemsPaise,
      packaging: o.packagingPaise,
      gstFood: o.gstFoodPaise,
      deliveryFee: o.deliveryFeePaise,
      deliveryGst: o.deliveryGstPaise,
      platformFee: o.platformFeePaise,
      platformGst: o.platformGstPaise,
      grandTotal: o.grandTotalPaise,
      dues: o.duesPaise,
      creditUsed: o.creditUsedPaise,
      riderPay: deliveryPay,
      commissionBp: o.commissionBp,
    });
    await tx.order.update({
      where: { id: orderId },
      data: { commissionPaise: s.commission, gstOnCommissionPaise: s.gstOnCommission, riderPayPaise: deliveryPay },
    });

    // Where the money is now: with the rider (cash), with the gateway (online), or with the shop
    // when it delivered the order itself (then it simply owes Momu that much less).
    const receivedBy =
      o.paymentMethod !== 'cod'
        ? ACCT.gatewayClearing
        : o.riderId
          ? ACCT.riderCash(o.riderId)
          : ACCT.shopPayable(o.shopId);
    await this.post(tx, { type: 'order_settlement', orderId, note: `Order ${o.orderNo} delivered` }, [
      [receivedBy, s.received],
      [ACCT.studentCredit(o.studentId), s.creditUsed],
      [ACCT.studentDues(o.studentId), -s.duesPaid],
      [ACCT.shopPayable(o.shopId), -s.shop],
      [ACCT.gst, -s.gst],
      [o.riderId ? ACCT.riderEarnings(o.riderId) : ACCT.shopPayable(o.shopId), -s.rider],
      [ACCT.momuRevenue, -s.momu],
    ]);
  }

  /**
   * A fee the student now owes (it is collected on their next order). A cancel fee goes to the
   * shop (doc 05 6.3). The refusal fee is to be split between the shop and the rider [Proposal];
   * until the owner sets the split, Momu holds it.
   */
  fee(tx: Tx, f: { type: 'cancel_fee' | 'refusal_fee'; studentId: string; shopId: string; orderId: string; amountPaise: number; note: string }) {
    const to = f.type === 'cancel_fee' ? ACCT.shopPayable(f.shopId) : ACCT.momuRevenue;
    return this.post(tx, { type: f.type, orderId: f.orderId, note: f.note }, [
      [ACCT.studentDues(f.studentId), f.amountPaise],
      [to, -f.amountPaise],
    ]);
  }

  /** Momu credit given to a student, paid for by `payer` (late credit and goodwill: Momu). */
  credit(
    tx: Tx,
    c: { type: 'late_credit' | 'goodwill_credit' | 'refund'; studentId: string; amountPaise: number; payer: Acct; orderId?: string; complaintId?: string; note: string; createdBy?: string },
  ) {
    return this.post(tx, { type: c.type, orderId: c.orderId, complaintId: c.complaintId, note: c.note, createdBy: c.createdBy }, [
      [c.payer, c.amountPaise],
      [ACCT.studentCredit(c.studentId), -c.amountPaise],
    ]);
  }

  /** A refund to the student's bank (paid by the owner by UPI in the pilot), paid for by `payer`. */
  refundToBank(tx: Tx, r: { studentId: string; amountPaise: number; payer: Acct; orderId: string; complaintId: string; note: string; createdBy?: string }) {
    return this.post(tx, { type: 'refund', orderId: r.orderId, complaintId: r.complaintId, note: r.note, createdBy: r.createdBy }, [
      [r.payer, r.amountPaise],
      [ACCT.cashClearing, -r.amountPaise],
    ]);
  }

  /** Current balance of an account (0 if it was never used). */
  async balance(a: Acct, tx: Tx = this.prisma): Promise<number> {
    const acct = await tx.ledgerAccount.findFirst({
      where: { ownerType: a.owner, ownerId: a.id ?? null, kind: a.kind },
      select: { balance: { select: { balancePaise: true } } },
    });
    return acct?.balance?.balancePaise ?? 0;
  }
}

@Global()
@Module({ providers: [LedgerService], exports: [LedgerService] })
export class LedgerModule {}
