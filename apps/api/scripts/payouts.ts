/**
 * Shop payouts from the command line, until the admin panel has its payout list
 * (doc 04 A-MONEY-01). Uses the same code as the API routes under /v1/admin/payouts.
 * For your PC and the test server only.
 *
 *   pnpm --filter @momu/api payouts                     what Momu owes each shop, and waiting payouts
 *   pnpm --filter @momu/api payouts create "Raghu Momo" make a payout of everything owed to that shop
 *   pnpm --filter @momu/api payouts paid <payoutId> <UTR>  the owner paid it by UPI
 *   pnpm --filter @momu/api payouts cancel <payoutId>   a mistake before paying
 *
 * Signed by a FAKE test admin (+91 90000 00090), created here if missing. No real money moves:
 * this only records what the owner paid by UPI.
 */
import { config } from 'dotenv';
config({ path: '../../.env' });

import { formatRupees, payoutPaidSchema } from '@momu/shared';
import { LedgerService } from '../src/ledger/ledger.service';
import { PayoutsService } from '../src/money/payouts.service';
import { PrismaService } from '../src/prisma/prisma.service';

const TEST_ADMIN = { phone: '+919000000090', name: 'Momu Admin Test' };
const day = (d: Date) => d.toISOString().slice(0, 10);

async function main() {
  const [cmd = 'list', ...args] = process.argv.slice(2);
  const prisma = new PrismaService();
  const payouts = new PayoutsService(prisma, new LedgerService(prisma));
  try {
    if (cmd === 'list') {
      const due = await payouts.due();
      if (!due.length) console.log('Momu owes no shop anything right now.');
      for (const d of due) {
        const p = d.pendingPayout;
        console.log(
          `${d.shopName}: owed ${formatRupees(d.owedPaise)}` +
            (p ? `  (payout ${p.id} of ${formatRupees(p.amountPaise)} waiting, ${day(p.periodFrom)} to ${day(p.periodTo)})` : ''),
        );
      }
      return;
    }
    if (cmd === 'create') {
      const name = args.join(' ');
      const shop = await prisma.shop.findFirst({ where: { name: { contains: name, mode: 'insensitive' } }, select: { id: true, name: true } });
      if (!name || !shop) throw new Error(`No shop named like "${name}"`);
      const p = await payouts.create(shop.id);
      console.log(`Payout ${p.id}: ${formatRupees(p.amountPaise)} to ${shop.name}, ${day(p.periodFrom)} to ${day(p.periodTo)}. Pay it by UPI, then: payouts paid ${p.id} <UTR>`);
      return;
    }
    if (cmd === 'paid' || cmd === 'cancel') {
      const [id, utr] = args;
      if (!id) throw new Error('Give the payout id');
      if (cmd === 'cancel') {
        const p = await payouts.cancel(id);
        console.log(`Payout ${p.id} cancelled.`);
        return;
      }
      const { utrRef } = payoutPaidSchema.parse({ utrRef: utr ?? '' });
      const admin = await prisma.user.upsert({ where: { phone: TEST_ADMIN.phone }, update: {}, create: { ...TEST_ADMIN, role: 'admin' } });
      if (admin.role !== 'admin') throw new Error(`${TEST_ADMIN.phone} is not an admin`);
      const p = await payouts.markPaid(admin.id, id, utrRef);
      console.log(`Payout ${p.id} of ${formatRupees(p.amountPaise)} marked paid (ref ${utrRef}).`);
      return;
    }
    throw new Error('Say list, create, paid or cancel');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  // A wrong input shows its plain message, not the whole check result.
  const issue = (e as { issues?: { message: string }[] }).issues?.[0];
  console.error(issue ? issue.message : (e as Error).message);
  process.exit(1);
});
