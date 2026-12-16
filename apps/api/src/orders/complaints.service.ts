import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  complaintOpenUntil,
  formatRupees,
  ORDER_RULES,
  type ComplaintDecisionInput,
  type ComplaintInput,
} from '@momu/shared';
import { checkPhoto, savePhoto } from '../common/photos';
import type { ComplaintStatus, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../push/push.service';
import { WalletService } from '../wallet/wallet.service';
import { LedgerService, refundPayer } from '../ledger/ledger.service';

/** What the admin panel sees of a complaint. */
const ADMIN_COMPLAINT = {
  id: true,
  type: true,
  text: true,
  itemIds: true,
  status: true,
  fault: true,
  refundPaise: true,
  refundTo: true,
  decisionNote: true,
  decidedAt: true,
  createdAt: true,
  photoFileId: true,
  raiser: { select: { name: true, phone: true } },
  order: {
    select: {
      id: true,
      orderNo: true,
      paymentMethod: true,
      grandTotalPaise: true,
      creditUsedPaise: true,
      deliveredAt: true,
      promisedAt: true,
      shop: { select: { name: true } },
      rider: { select: { code: true } },
      items: { select: { id: true, name: true, qty: true, linePaise: true, removedAt: true } },
      // The shop's packing photo at Ready, to compare (GET admin/complaints/orders/:orderId/packing-photo).
      files: { where: { purpose: 'packing_photo' }, take: 1, select: { fileId: true } },
    },
  },
} satisfies Prisma.ComplaintSelect;

/**
 * Complaints (doc 01 S-HELP-01; doc 04 A-CMP-01). The student raises one from the order screen
 * within 30 minutes of delivery; Momu decides it. Automatic decisions by trust score (doc 00)
 * come when trust scores exist; until then every complaint waits for the admin.
 */
@Injectable()
export class ComplaintsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
    private readonly push: PushService,
    private readonly ledger: LedgerService,
  ) {}

  async raise(studentId: string, orderId: string, input: ComplaintInput) {
    const photo = input.photo ? checkPhoto(input.photo) : null;
    await this.prisma.$transaction(async (tx) => {
      // Locks the order so two taps can't open two complaints.
      const [locked] = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM orders WHERE id = ${orderId}::uuid AND student_id = ${studentId}::uuid FOR UPDATE`;
      if (!locked) throw new NotFoundException('Order not found');
      const o = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        select: { status: true, deliveredAt: true, items: { select: { id: true } } },
      });
      if (o.status !== 'delivered' || !o.deliveredAt) {
        throw new ConflictException('A complaint can be raised after the order is delivered');
      }
      if (complaintOpenUntil(o.deliveredAt).getTime() < Date.now()) {
        throw new ConflictException(
          `Complaints can be raised up to ${ORDER_RULES.complaintWindowMin} minutes after delivery. Please contact Momu support`,
        );
      }
      if (await tx.complaint.count({ where: { orderId, status: 'open' } })) {
        throw new ConflictException('This order already has an open complaint. We’ll tell you when it’s decided');
      }
      const known = new Set(o.items.map((i) => i.id));
      const itemIds = [...new Set(input.itemIds ?? [])];
      if (itemIds.some((i) => !known.has(i))) throw new BadRequestException('Tick items from this order');

      const photoFileId = photo ? await savePhoto(tx, 'complaint_photo', studentId, photo) : null;
      await tx.complaint.create({
        data: { orderId, raisedBy: studentId, type: input.type, text: input.text || null, itemIds, photoFileId },
      });
      await tx.orderEvent.create({
        data: { orderId, event: 'complaint', actorType: 'student', actorId: studentId, data: { type: input.type } },
      });
    });
  }

  /** The complaint photo, for the student who sent it or for Momu staff. */
  async photo(complaintId: string, viewer: { id: string; staff: boolean }) {
    const c = await this.prisma.complaint.findUnique({
      where: { id: complaintId },
      select: { raisedBy: true, photo: { select: { mime: true, data: true, deletedAt: true } } },
    });
    if (!c || (!viewer.staff && c.raisedBy !== viewer.id)) throw new NotFoundException('Photo not found');
    if (!c.photo?.data || c.photo.deletedAt) throw new NotFoundException('Photo not found');
    return { mime: c.photo.mime, data: Buffer.from(c.photo.data) };
  }

  /** The shop's packing photo of an order, for Momu staff. */
  async packingPhoto(orderId: string) {
    const f = await this.prisma.orderFile.findFirst({
      where: { orderId, purpose: 'packing_photo' },
      orderBy: { createdAt: 'desc' },
      select: { file: { select: { mime: true, data: true, deletedAt: true } } },
    });
    if (!f?.file.data || f.file.deletedAt) throw new NotFoundException('No packing photo');
    return { mime: f.file.mime, data: Buffer.from(f.file.data) };
  }

  /** Admin panel: complaints, open ones first by age (A-CMP-01). */
  list(status: ComplaintStatus | undefined) {
    return this.prisma.complaint.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: status === 'open' ? 'asc' : 'desc' },
      take: 100,
      select: ADMIN_COMPLAINT,
    });
  }

  /**
   * Momu decides. An approved refund up to ₹300 goes to Momu credit at once; a bigger one is
   * marked for the bank (paid by hand until online payments and refunds come in Phase 5).
   */
  async decide(adminId: string, id: string, d: ComplaintDecisionInput) {
    const refund = d.approve ? d.refundPaise : 0;
    const done = await this.prisma.$transaction(async (tx) => {
      const c = await tx.complaint.findUnique({
        where: { id },
        select: {
          status: true,
          raisedBy: true,
          orderId: true,
          order: { select: { orderNo: true, grandTotalPaise: true, creditUsedPaise: true, shopId: true, riderId: true } },
        },
      });
      if (!c) throw new NotFoundException('Complaint not found');
      if (c.status !== 'open') throw new ConflictException('This complaint is already decided');
      const paid = c.order.grandTotalPaise + c.order.creditUsedPaise;
      if (refund > paid) throw new BadRequestException(`The refund can be up to ${formatRupees(paid)}, what the order cost`);
      const refundTo = refund === 0 ? null : refund <= ORDER_RULES.creditRefundMax ? 'credit' : 'bank';

      const changed = await tx.complaint.updateMany({
        where: { id, status: 'open' },
        data: {
          status: d.approve ? 'approved' : 'rejected',
          fault: d.fault,
          refundPaise: refund,
          refundTo,
          decidedBy: adminId,
          decisionNote: d.note,
          decidedAt: new Date(),
        },
      });
      if (changed.count !== 1) throw new ConflictException('This complaint was just decided');
      if (refundTo === 'credit') {
        await this.wallet.add(tx, {
          userId: c.raisedBy,
          kind: 'refund',
          amountPaise: refund,
          orderId: c.orderId,
          complaintId: id,
          note: `Refund for order ${c.order.orderNo}`,
        });
      }
      // Whoever was at fault pays for the refund (doc 05 6.3): the shop or rider from their next
      // payout, otherwise Momu.
      if (refundTo) {
        const payer = refundPayer(d.fault, c.order);
        const head = { studentId: c.raisedBy, amountPaise: refund, payer, orderId: c.orderId, complaintId: id, createdBy: adminId };
        if (refundTo === 'credit') await this.ledger.credit(tx, { ...head, type: 'refund', note: `Refund for order ${c.order.orderNo} (to Momu credit)` });
        else await this.ledger.refundToBank(tx, { ...head, note: `Refund for order ${c.order.orderNo} (to bank, paid by UPI)` });
      }
      await tx.orderEvent.create({
        data: {
          orderId: c.orderId,
          event: 'complaint_decided',
          actorType: 'admin',
          actorId: adminId,
          data: { approve: d.approve, refundPaise: refund, refundTo, fault: d.fault },
        },
      });
      return { orderId: c.orderId, refundTo };
    });

    const body = !d.approve
      ? 'We looked at your complaint. Open the app to see why it wasn’t approved'
      : done.refundTo === 'credit'
        ? `${formatRupees(refund)} is added to your Momu credit`
        : done.refundTo === 'bank'
          ? `${formatRupees(refund)} will reach your bank in 3–7 days`
          : 'Your complaint is approved. Open the app to see the details';
    void this.push.toStudent(done.orderId, 'Complaint decided', body);
    return this.prisma.complaint.findUniqueOrThrow({ where: { id }, select: ADMIN_COMPLAINT });
  }
}

