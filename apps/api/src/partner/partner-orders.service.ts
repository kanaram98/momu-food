import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ORDER_RULES,
  riderSpot,
  roadMeters,
  travelMinutes,
  type OrderHistoryQuery,
  type RejectOrderInput,
} from '@momu/shared';
import type { PhotoUpload } from '@momu/shared';
import { checkPhoto, savePhoto } from '../common/photos';
import type { OrderStatus, Prisma } from '../generated/prisma/client';
import { OrderStatusService } from '../orders/order-status.service';
import { PushService } from '../push/push.service';
import { PrismaService } from '../prisma/prisma.service';

const NO_ANSWER_MS = 3 * 60_000;

/** The shop's "Now" board (doc 02 P-ORD-04): New, Preparing, Ready and Picked up. */
const BOARD_STATUSES: OrderStatus[] = ['placed', 'accepted', 'ready', 'picked_up'];
/** Picked-up orders stay on the board this long, then they are only in History. */
const PICKED_SHOWN_MS = 60 * 60_000;

/**
 * What a shop may see about an order. The student's phone number, address and delivery
 * code are never sent to the shop (Shop-Order screen), only their first name.
 */
const SHOP_ORDER = {
  id: true,
  orderNo: true,
  status: true,
  paymentMethod: true,
  studentNote: true,
  prepMin: true,
  extraPrepMin: true,
  itemsPaise: true,
  packagingPaise: true,
  placedAt: true,
  acceptedAt: true,
  readyAt: true,
  riderAssignedAt: true,
  riderAtShopAt: true,
  pickedAt: true,
  closedAt: true,
  changeAskedAt: true,
  cancelledBy: true,
  cancelReason: true,
  student: { select: { name: true } },
  shop: { select: { lat: true, lng: true } },
  rider: { select: { code: true, lastLat: true, lastLng: true, lastSeenAt: true, user: { select: { name: true } } } },
  items: {
    orderBy: { id: 'asc' },
    select: {
      id: true,
      name: true,
      isVeg: true,
      unitPaise: true,
      qty: true,
      linePaise: true,
      options: true,
      removeAsked: true,
      removedAt: true,
    },
  },
  // Who accepted it, for "Accepted by Ramesh" on the shop's other phones (P-ORD-01).
  events: { where: { toStatus: 'accepted' }, take: 1, select: { actorId: true } },
  // The packing photo taken at Ready (P-ORD-08).
  files: { where: { purpose: 'packing_photo' }, orderBy: { createdAt: 'desc' }, take: 1, select: { fileId: true } },
} satisfies Prisma.OrderSelect;

type ShopOrderRow = Prisma.OrderGetPayload<{ select: typeof SHOP_ORDER }>;

const REJECT_TEXT: Record<RejectOrderInput['reason'], string> = {
  item_not_available: 'Item not available',
  shop_closing: 'Shop closing',
  too_busy: 'Too busy right now',
  other: 'Other reason',
};

@Injectable()
export class PartnerOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly status: OrderStatusService,
    private readonly push: PushService,
  ) {}

  /**
   * active = the board: new, preparing, ready, and picked up in the last hour (oldest first);
   * history = finished orders, newest first, with search by order number and dates (P-ORD-11).
   */
  async list(shopId: string, view: 'active' | 'history', filter: OrderHistoryQuery = {}) {
    const active = view === 'active';
    const where: Prisma.OrderWhereInput = active
      ? {
          shopId,
          status: { in: BOARD_STATUSES },
          OR: [{ status: { not: 'picked_up' } }, { pickedAt: { gt: new Date(Date.now() - PICKED_SHOWN_MS) } }],
        }
      : {
          shopId,
          status: { notIn: BOARD_STATUSES },
          ...(filter.q ? { orderNo: { contains: filter.q.trim().toUpperCase() } } : {}),
          ...(filter.from || filter.to
            ? { placedAt: { ...(filter.from ? { gte: indiaDayStart(filter.from) } : {}), ...(filter.to ? { lt: indiaDayStart(filter.to, 1) } : {}) } }
            : {}),
        };
    const rows = await this.prisma.order.findMany({
      where,
      orderBy: { placedAt: active ? 'asc' : 'desc' },
      take: active ? 100 : 50,
      select: SHOP_ORDER,
    });
    const names = await this.acceptedByNames(rows);
    return rows.map((o) => toShopView(o, names));
  }

  async findOne(shopId: string, id: string) {
    const row = await this.prisma.order.findFirst({ where: { id, shopId }, select: SHOP_ORDER });
    if (!row) throw new NotFoundException('Order not found');
    return toShopView(row, await this.acceptedByNames([row]));
  }

  async accept(shopId: string, userId: string, id: string, prepMin: number) {
    await this.status.change({ orderId: id, shopId, to: 'accepted', actor: 'shop', actorId: userId, set: { prepMin }, data: { prepMin } });
    return this.findOne(shopId, id);
  }

  async reject(shopId: string, userId: string, id: string, input: RejectOrderInput) {
    const reason = input.note ? `${REJECT_TEXT[input.reason]}: ${input.note}` : REJECT_TEXT[input.reason];
    await this.status.change({
      orderId: id,
      shopId,
      to: 'rejected',
      actor: 'shop',
      actorId: userId,
      set: { cancelledBy: 'shop', cancelReason: reason },
      data: { reason: input.reason },
    });
    return this.findOne(shopId, id);
  }

  /**
   * Mark Ready with a camera photo of the sealed packet (doc 02 P-ORD-08; doc 05: an order
   * can't be Ready without a packing photo) [Approved]. The photo is saved first; if the order
   * can't become Ready after all (e.g. cancelled meanwhile), the photo is removed again.
   */
  async ready(shopId: string, userId: string, id: string, packingPhoto: PhotoUpload) {
    const o = await this.own(shopId, id);
    if (o.changeAskedAt) throw new ConflictException('Wait for the student to answer the item change first');
    if (o.status !== 'accepted') throw new ConflictException(`This order is ${o.status.replace('_', ' ')}; it can't be marked ready`);
    const photo = checkPhoto(packingPhoto);
    const fileId = await this.prisma.$transaction(async (tx) => {
      const fid = await savePhoto(tx, 'packing_photo', userId, photo);
      await tx.orderFile.create({ data: { orderId: id, fileId: fid, purpose: 'packing_photo' } });
      return fid;
    });
    try {
      await this.status.change({ orderId: id, shopId, to: 'ready', actor: 'shop', actorId: userId, data: { packingPhoto: fileId } });
    } catch (e) {
      await this.prisma.$transaction([
        this.prisma.orderFile.deleteMany({ where: { fileId } }),
        this.prisma.storedFile.delete({ where: { id: fileId } }),
      ]);
      throw e;
    }
    return this.findOne(shopId, id);
  }

  /** The packing photo of one of this shop's orders. */
  async packingPhoto(shopId: string, id: string) {
    const f = await this.prisma.orderFile.findFirst({
      where: { orderId: id, purpose: 'packing_photo', order: { shopId } },
      orderBy: { createdAt: 'desc' },
      select: { file: { select: { mime: true, data: true, deletedAt: true } } },
    });
    if (!f?.file.data || f.file.deletedAt) throw new NotFoundException('No packing photo');
    return { mime: f.file.mime, data: Buffer.from(f.file.data) };
  }

  /** "Need more time" (doc 02 P-ORD-07 [Proposal]): once per order, +10 minutes. */
  async moreTime(shopId: string, userId: string, id: string) {
    const add = ORDER_RULES.moreTimeMin;
    const o = await this.own(shopId, id);
    if (o.status !== 'accepted') throw new ConflictException('Only while you are preparing the order');
    if (o.extraPrepMin > 0) throw new ConflictException('You already added time to this order');
    await this.prisma.$transaction([
      this.prisma.order.update({
        where: { id },
        data: {
          extraPrepMin: add,
          ...(o.promisedAt ? { promisedAt: new Date(o.promisedAt.getTime() + add * 60_000) } : {}),
        },
      }),
      this.prisma.orderEvent.create({
        data: { orderId: id, event: 'more_time', actorType: 'shop', actorId: userId, data: { minutes: add } },
      }),
    ]);
    await this.push.toStudent(id, `${o.shopName} needs ${add} more minutes`, 'Your food is a little late. Sorry!');
    return this.findOne(shopId, id);
  }

  /**
   * Remove out-of-stock lines (doc 02 P-ORD-06): allowed before Ready, never every line.
   * The student is asked to approve within 3 minutes (doc 01 S-ORD-05).
   */
  async removeItems(shopId: string, userId: string, id: string, itemIds: string[]) {
    const o = await this.prisma.order.findFirst({
      where: { id, shopId },
      select: { status: true, changeAskedAt: true, items: { select: { id: true, name: true, removedAt: true } } },
    });
    if (!o) throw new NotFoundException('Order not found');
    if (o.status !== 'accepted') throw new ConflictException('Items can be removed only while you are preparing the order');
    if (o.changeAskedAt) throw new ConflictException('The student is still answering your last change');
    const left = o.items.filter((i) => !i.removedAt);
    const chosen = left.filter((i) => itemIds.includes(i.id));
    if (chosen.length !== itemIds.length) throw new ConflictException('Item not found in this order');
    if (chosen.length === left.length) throw new ConflictException('You can’t remove every item. Reject the order instead');

    await this.prisma.$transaction([
      this.prisma.orderItem.updateMany({ where: { id: { in: itemIds }, orderId: id }, data: { removeAsked: true } }),
      this.prisma.order.update({ where: { id }, data: { changeAskedAt: new Date() } }),
      this.prisma.orderEvent.create({
        data: {
          orderId: id,
          event: 'item_change_asked',
          actorType: 'shop',
          actorId: userId,
          data: { items: chosen.map((i) => i.name) },
        },
      }),
    ]);
    await this.push.toStudent(
      id,
      'An item is out of stock',
      `${chosen.map((i) => i.name).join(', ')}: open the order to say OK or cancel within ${ORDER_RULES.itemChangeAnswerMin} minutes`,
    );
    return this.findOne(shopId, id);
  }

  /** "Rider took the order" (doc 02 P-ORD-09): when the rider forgot to tap Picked up. */
  async riderTookOrder(shopId: string, userId: string, id: string) {
    const o = await this.own(shopId, id);
    if (!o.riderId) throw new ConflictException('No rider has this order yet');
    await this.status.change({ orderId: id, shopId, to: 'picked_up', actor: 'shop', actorId: userId, data: { by: 'shop' } });
    return this.findOne(shopId, id);
  }

  private async own(shopId: string, id: string) {
    const o = await this.prisma.order.findFirst({
      where: { id, shopId },
      select: { status: true, extraPrepMin: true, promisedAt: true, riderId: true, changeAskedAt: true, shop: { select: { name: true } } },
    });
    if (!o) throw new NotFoundException('Order not found');
    return { ...o, shopName: o.shop.name };
  }

  /** First names of the staff who accepted these orders. */
  private async acceptedByNames(rows: ShopOrderRow[]) {
    const ids = [...new Set(rows.map((r) => r.events[0]?.actorId).filter((x): x is string => !!x))];
    if (!ids.length) return new Map<string, string>();
    const users = await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
    return new Map(users.map((u) => [u.id, u.name?.split(' ')[0] ?? 'Staff']));
  }
}

/** Midnight in India (UTC+5:30) of a "YYYY-MM-DD" day, plus `addDays`. */
function indiaDayStart(day: string, addDays = 0) {
  const d = new Date(`${day}T00:00:00+05:30`);
  return new Date(d.getTime() + addDays * 24 * 60 * 60_000);
}

function toShopView(o: ShopOrderRow, acceptedBy: Map<string, string>) {
  const { student, shop, rider, events, files, ...rest } = o;
  const shopPoint = shop.lat != null && shop.lng != null ? { lat: shop.lat, lng: shop.lng } : null;
  const riderPoint = rider?.lastLat != null && rider.lastLng != null ? { lat: rider.lastLat, lng: rider.lastLng } : null;
  const waitingForRider = o.status === 'accepted' || o.status === 'ready';
  return {
    ...rest,
    items: o.items.map((i) => ({ ...i, options: (i.options ?? []) as { name: string; pricePaise: number }[] })),
    hasPackingPhoto: files.length > 0,
    studentFirstName: student.name?.split(' ')[0] ?? 'Student',
    /** The shop's own map point, for the rider map. */
    shopPoint,
    acceptedBy: events[0]?.actorId ? (acceptedBy.get(events[0].actorId) ?? null) : null,
    /** The rider (doc 02 P-ORD-04, 05): name, short code, at the shop or how far away. */
    rider: rider
      ? {
          name: rider.user.name?.split(' ')[0] ?? rider.code,
          code: rider.code,
          atShop: !!o.riderAtShopAt,
          etaMin:
            waitingForRider && !o.riderAtShopAt && shopPoint && riderPoint
              ? Math.max(1, travelMinutes(roadMeters(riderPoint, shopPoint)))
              : null,
          /** The rider on the shop's map while coming for pick up; not after (the student's place stays private). */
          location: waitingForRider && !o.riderAtShopAt ? riderSpot(rider) : null,
        }
      : null,
    /** New orders: the shop must answer before this time or the order expires. */
    answerBy: o.status === 'placed' ? new Date(o.placedAt.getTime() + NO_ANSWER_MS) : null,
    /** Accepted orders: when the food should be ready (with any "Need more time"). */
    readyBy:
      o.acceptedAt && o.prepMin ? new Date(o.acceptedAt.getTime() + (o.prepMin + o.extraPrepMin) * 60_000) : null,
    /** The student must answer the item change before this time. */
    changeAnswerBy: o.changeAskedAt
      ? new Date(o.changeAskedAt.getTime() + ORDER_RULES.itemChangeAnswerMin * 60_000)
      : null,
  };
}
