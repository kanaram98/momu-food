import { Injectable } from '@nestjs/common';
import { ORDER_RULES } from '@momu/shared';
import type { CreditKind, OrderStatus, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ACCT, LedgerService } from '../ledger/ledger.service';

type Tx = Prisma.TransactionClient;

/** Orders that end without the student paying: the dues and credit put on them come back. */
const NOT_PAID: OrderStatus[] = ['cancelled', 'rejected', 'expired', 'undelivered'];

/**
 * The student's money with Momu (doc 01 S-CART-05, S-WAL-01, S-WAL-02): Momu credit and unpaid
 * fees (dues). Credit is a list of additions and uses (student_credits); its sum is the balance.
 * In Phase 5 both move into the ledger accounts of doc 05 section 4.7.
 */
@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  /** Credit balance. Pass `tx` inside a transaction that has locked the student (lockStudent). */
  async balance(userId: string, tx: Tx = this.prisma): Promise<number> {
    const r = await tx.studentCredit.aggregate({ where: { userId }, _sum: { amountPaise: true } });
    return r._sum.amountPaise ?? 0;
  }

  /** Fees not yet paid and not waiting on an order in progress. */
  openDues(userId: string, tx: Tx = this.prisma) {
    return tx.studentDue.findMany({
      where: { userId, settledAt: null },
      orderBy: { createdAt: 'asc' },
      select: { id: true, amountPaise: true, reason: true, createdAt: true, orderId: true },
    });
  }

  /**
   * One student's money changes one at a time: two orders placed at the same moment must not
   * both spend the same credit. Locks the student's row until the transaction ends.
   */
  async lockStudent(tx: Tx, userId: string) {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
  }

  add(tx: Tx, e: { userId: string; kind: CreditKind; amountPaise: number; orderId?: string; complaintId?: string; note: string }) {
    return tx.studentCredit.create({ data: e });
  }

  /** The Momu credit screen: balance, every addition and use, and unpaid fees. */
  async mine(userId: string) {
    const [entries, dues] = await Promise.all([
      this.prisma.studentCredit.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: { id: true, kind: true, amountPaise: true, note: true, createdAt: true, order: { select: { id: true, orderNo: true } } },
      }),
      this.openDues(userId),
    ]);
    return {
      balancePaise: await this.balance(userId),
      entries,
      dues,
      duesPaise: dues.reduce((s, d) => s + d.amountPaise, 0),
    };
  }

  /**
   * Called inside the status change, in the same transaction. Returns an alert for the
   * student, if any, to send once the change is saved.
   * - Order didn't go through (cancelled, rejected, expired, undelivered): the dues it
   *   collected are unpaid again, and the credit used on it comes back.
   * - Cash order where the student couldn't be reached: a refusal; a fee goes to dues
   *   (S-ORD-07). Cash on delivery then stays off (codAllowed counts these orders).
   * - Delivered 30+ minutes after the promised time: late credit (S-ORD-06).
   */
  async afterStatus(tx: Tx, orderId: string, to: OrderStatus): Promise<[string, string] | null> {
    const o = await tx.order.findUnique({
      where: { id: orderId },
      select: { studentId: true, shopId: true, orderNo: true, paymentMethod: true, creditUsedPaise: true, promisedAt: true, deliveredAt: true },
    });
    if (!o) return null;

    if (NOT_PAID.includes(to)) {
      await tx.studentDue.updateMany({ where: { paidOrderId: orderId }, data: { settledAt: null, paidOrderId: null } });
      const back = await tx.studentCredit.count({ where: { orderId, kind: 'given_back' } });
      if (o.creditUsedPaise > 0 && back === 0) {
        await this.add(tx, {
          userId: o.studentId,
          kind: 'given_back',
          amountPaise: o.creditUsedPaise,
          orderId,
          note: `Order ${o.orderNo} didn’t go through: credit given back`,
        });
      }
    }

    if (to === 'undelivered' && o.paymentMethod === 'cod' && ORDER_RULES.refusalFee > 0) {
      await tx.studentDue.create({
        data: { userId: o.studentId, orderId, amountPaise: ORDER_RULES.refusalFee, reason: 'Not reachable at delivery (cash order)' },
      });
      await this.ledger.fee(tx, {
        type: 'refusal_fee',
        studentId: o.studentId,
        shopId: o.shopId,
        orderId,
        amountPaise: ORDER_RULES.refusalFee,
        note: `Order ${o.orderNo}: not reachable at delivery (cash order)`,
      });
    }

    if (to === 'delivered' && o.promisedAt && o.deliveredAt) {
      const lateMin = (o.deliveredAt.getTime() - o.promisedAt.getTime()) / 60_000;
      const already = await tx.studentCredit.count({ where: { orderId, kind: 'late_credit' } });
      if (lateMin >= ORDER_RULES.lateCreditAfterMin && ORDER_RULES.lateCreditPaise > 0 && already === 0) {
        await this.add(tx, {
          userId: o.studentId,
          kind: 'late_credit',
          amountPaise: ORDER_RULES.lateCreditPaise,
          orderId,
          note: `Sorry, order ${o.orderNo} was late`,
        });
        await this.ledger.credit(tx, {
          type: 'late_credit',
          studentId: o.studentId,
          amountPaise: ORDER_RULES.lateCreditPaise,
          payer: ACCT.momuExpense,
          orderId,
          note: `Order ${o.orderNo} was late`,
        });
        const rupees = ORDER_RULES.lateCreditPaise / 100;
        return ['Sorry we were late', `₹${rupees} Momu credit is added for your next order`];
      }
    }
    return null;
  }
}
