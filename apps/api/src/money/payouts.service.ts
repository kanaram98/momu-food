import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { indiaDate } from '@momu/shared';
import { PrismaService } from '../prisma/prisma.service';
import { ACCT, LedgerService } from '../ledger/ledger.service';

const PAYOUT_VIEW = {
  id: true,
  payeeType: true,
  payeeId: true,
  amountPaise: true,
  periodFrom: true,
  periodTo: true,
  status: true,
  method: true,
  utrRef: true,
  paidAt: true,
  createdAt: true,
} as const;

/**
 * Shop payouts (doc 04 A-MONEY-01, doc 05 payouts). Pilot: the owner pays each shop by UPI from
 * the admin payout list, then types the UPI reference here. A payout covers every ledger
 * transaction on the shop's payable account not yet in another payout; each is paid only once.
 * How often shops are paid (daily or weekly) is still [Open]: the admin decides when to make one.
 */
@Injectable()
export class PayoutsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  /** Shops Momu owes money to now, most owed first. */
  async due() {
    const rows = await this.prisma.$queryRaw<{ shop_id: string; name: string; owed: number }[]>`
      SELECT s.id AS shop_id, s.name, (-b.balance_paise)::int AS owed
      FROM ledger_accounts a
      JOIN account_balances b ON b.account_id = a.id
      JOIN shops s ON s.id = a.owner_id
      WHERE a.owner_type = 'shop' AND a.kind = 'payable' AND b.balance_paise < 0
      ORDER BY b.balance_paise ASC`;
    const pending = await this.prisma.payout.findMany({
      where: { payeeType: 'shop', status: 'pending' },
      select: PAYOUT_VIEW,
    });
    return rows.map((r) => ({
      shopId: r.shop_id,
      shopName: r.name,
      owedPaise: r.owed,
      pendingPayout: pending.find((p) => p.payeeId === r.shop_id) ?? null,
    }));
  }

  list(status?: 'pending' | 'paid' | 'failed' | 'cancelled') {
    return this.prisma.payout.findMany({
      where: { payeeType: 'shop', ...(status ? { status } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: PAYOUT_VIEW,
    });
  }

  /** A payout of everything owed to the shop that isn't in another payout yet. */
  async create(shopId: string) {
    return this.prisma.$transaction(async (tx) => {
      // One payout at a time per shop: two admins tapping at once must not pay the same orders twice.
      const shop = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM shops WHERE id = ${shopId}::uuid FOR UPDATE`;
      if (shop.length === 0) throw new NotFoundException('Shop not found');
      const open = await tx.payout.count({ where: { payeeType: 'shop', payeeId: shopId, status: 'pending' } });
      if (open > 0) throw new ConflictException('This shop already has a payout waiting. Mark it paid or cancel it first');

      const accountId = await this.ledger.account(tx, ACCT.shopPayable(shopId));
      const unpaid = await tx.$queryRaw<{ transaction_id: string; amount: number; at: Date }[]>`
        SELECT e.transaction_id, SUM(e.amount_paise)::int AS amount, MIN(e.created_at) AS at
        FROM ledger_entries e
        JOIN ledger_transactions t ON t.id = e.transaction_id
        WHERE e.account_id = ${accountId}::uuid
          AND t.type <> 'payout'
          AND NOT EXISTS (SELECT 1 FROM payout_lines l WHERE l.ledger_transaction_id = e.transaction_id)
        GROUP BY e.transaction_id`;
      const owed = -unpaid.reduce((s, u) => s + u.amount, 0);
      if (owed <= 0) throw new ConflictException('Nothing to pay this shop right now');

      const times = unpaid.map((u) => u.at.getTime());
      const payout = await tx.payout.create({
        data: {
          payeeType: 'shop',
          payeeId: shopId,
          amountPaise: owed,
          periodFrom: new Date(indiaDate(new Date(Math.min(...times)))),
          periodTo: new Date(indiaDate(new Date(Math.max(...times)))),
        },
        select: PAYOUT_VIEW,
      });
      await tx.payoutLine.createMany({
        data: unpaid.map((u) => ({ payoutId: payout.id, ledgerTransactionId: u.transaction_id, amountPaise: -u.amount })),
      });
      return payout;
    });
  }

  /** The owner paid it: the shop's payable account goes back toward zero. */
  async markPaid(adminId: string, id: string, utrRef: string) {
    return this.prisma.$transaction(async (tx) => {
      const changed = await tx.payout.updateMany({
        where: { id, status: 'pending' },
        data: { status: 'paid', utrRef, paidAt: new Date(), paidBy: adminId },
      });
      if (changed.count !== 1) throw new ConflictException('This payout is not waiting to be paid');
      const p = await tx.payout.findUniqueOrThrow({ where: { id }, select: PAYOUT_VIEW });
      await this.ledger.post(
        tx,
        { type: 'payout', payoutId: id, note: `Paid by UPI, ref ${utrRef}`, createdBy: adminId },
        [
          [ACCT.shopPayable(p.payeeId), p.amountPaise],
          [ACCT.cashClearing, -p.amountPaise],
        ],
      );
      return p;
    });
  }

  /** A mistake before paying: the payout goes, and its orders can be paid in a new one. */
  async cancel(id: string) {
    return this.prisma.$transaction(async (tx) => {
      const changed = await tx.payout.updateMany({ where: { id, status: 'pending' }, data: { status: 'cancelled' } });
      if (changed.count !== 1) throw new ConflictException('Only a payout that is waiting can be cancelled');
      await tx.payoutLine.deleteMany({ where: { payoutId: id } });
      return tx.payout.findUniqueOrThrow({ where: { id }, select: PAYOUT_VIEW });
    });
  }

  /** For the shop's own screen. */
  forShop(shopId: string) {
    return this.prisma.payout.findMany({
      where: { payeeType: 'shop', payeeId: shopId, status: { in: ['pending', 'paid'] } },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: PAYOUT_VIEW,
    });
  }
}
