/**
 * Puts orders delivered before the money ledger existed into the ledger (doc 05 section 6),
 * so shop earnings and payouts include them. Safe to run again: an order already in the
 * ledger is skipped. Run once on each database after the *_money_ledger migration.
 *
 *   pnpm --filter @momu/api ledger-backfill
 *
 * Only delivered orders are settled. Credit, refunds and fees from before the ledger stay in
 * student_credits and student_dues as they are (test data only).
 */
import { config } from 'dotenv';
config({ path: '../../.env' });

import { LedgerService } from '../src/ledger/ledger.service';
import { PrismaService } from '../src/prisma/prisma.service';

async function main() {
  const prisma = new PrismaService();
  const ledger = new LedgerService(prisma);
  try {
    const orders = await prisma.order.findMany({
      where: { status: 'delivered', ledgerTxns: { none: { type: 'order_settlement' } } },
      orderBy: { deliveredAt: 'asc' },
      select: { id: true, orderNo: true },
    });
    for (const o of orders) {
      await prisma.$transaction((tx) => ledger.settleDelivered(tx, o.id));
      console.log(`${o.orderNo}: added to the ledger`);
    }
    const total = await prisma.accountBalance.aggregate({ _sum: { balancePaise: true } });
    console.log(`${orders.length} order(s) added. All accounts together: ${total._sum.balancePaise ?? 0} paise (must be 0).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
