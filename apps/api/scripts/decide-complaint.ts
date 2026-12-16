/**
 * Decide a student's complaint from the command line, until the admin panel has its
 * complaints screen (doc 04 A-CMP-01). Uses the same code as the API route
 * POST /v1/admin/complaints/:id/decide. For your PC and the test server only.
 *
 *   pnpm --filter @momu/api decide-complaint list
 *   pnpm --filter @momu/api decide-complaint MF-261216-001 approve 50 shop "Raita was missing"
 *   pnpm --filter @momu/api decide-complaint MF-261216-001 reject 0 none "Photo shows the full order"
 *
 * The refund is in rupees: up to ₹300 goes to Momu credit at once, more is marked for the bank.
 * Decisions are signed by a FAKE test admin (+91 90000 00090), created here if missing.
 * No push alert is sent from here (the API sends it when the admin panel decides).
 */
import { config } from 'dotenv';
config({ path: '../../.env' });

import { FAULT_PARTIES, complaintDecisionSchema, formatRupees, type FaultParty } from '@momu/shared';
import { ComplaintsService } from '../src/orders/complaints.service';
import { PrismaService } from '../src/prisma/prisma.service';
import type { PushService } from '../src/push/push.service';
import { WalletService } from '../src/wallet/wallet.service';
import { LedgerService } from '../src/ledger/ledger.service';

const TEST_ADMIN = { phone: '+919000000090', name: 'Momu Admin Test' };

async function main() {
  const [orderNo, verdict, rupees = '0', fault = 'unclear', ...noteWords] = process.argv.slice(2);
  const prisma = new PrismaService();
  const noPush = { toStudent: async () => undefined } as unknown as PushService;
  const ledger = new LedgerService(prisma);
  const complaints = new ComplaintsService(prisma, new WalletService(prisma, ledger), noPush, ledger);
  try {
    if (!orderNo || orderNo === 'list') {
      const open = await complaints.list('open');
      if (!open.length) console.log('No open complaints.');
      for (const c of open) {
        const items = c.order.items.filter((i) => (c.itemIds as string[]).includes(i.id)).map((i) => i.name);
        console.log(
          `${c.order.orderNo}  ${c.type}${items.length ? ` (${items.join(', ')})` : ''}  ${c.text ?? ''}  photo: ${c.photoFileId ? 'yes' : 'no'}  ` +
            `order ${formatRupees(c.order.grandTotalPaise + c.order.creditUsedPaise)}  ${c.order.shop.name}`,
        );
      }
      return;
    }
    if (verdict !== 'approve' && verdict !== 'reject') throw new Error('Say approve or reject');
    if (!FAULT_PARTIES.includes(fault as FaultParty)) throw new Error(`Fault is one of: ${FAULT_PARTIES.join(', ')}`);

    const order = await prisma.order.findUnique({ where: { orderNo }, select: { id: true } });
    if (!order) throw new Error(`No order ${orderNo}`);
    const c = await prisma.complaint.findFirst({ where: { orderId: order.id, status: 'open' }, select: { id: true } });
    if (!c) throw new Error(`Order ${orderNo} has no open complaint`);

    const admin = await prisma.user.upsert({
      where: { phone: TEST_ADMIN.phone },
      update: {},
      create: { ...TEST_ADMIN, role: 'admin' },
    });
    if (admin.role !== 'admin') throw new Error(`${TEST_ADMIN.phone} is not an admin`);

    const input = complaintDecisionSchema.parse({
      approve: verdict === 'approve',
      refundPaise: Math.round(Number(rupees) * 100),
      fault,
      note: noteWords.join(' ') || (verdict === 'approve' ? 'Approved' : 'Not approved'),
    });
    const done = await complaints.decide(admin.id, c.id, input);
    console.log(`${orderNo}: ${done.status}, refund ${formatRupees(done.refundPaise)}${done.refundTo ? ` to ${done.refundTo}` : ''}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
