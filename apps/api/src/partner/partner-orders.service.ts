import { Injectable, NotFoundException } from '@nestjs/common';
import { SHOP_ACTIVE_STATUSES, type RejectOrderInput } from '@momu/shared';
import type { Prisma } from '../generated/prisma/client';
import { OrderStatusService } from '../orders/order-status.service';
import { PrismaService } from '../prisma/prisma.service';

const NO_ANSWER_MS = 3 * 60_000;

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
  itemsPaise: true,
  packagingPaise: true,
  placedAt: true,
  acceptedAt: true,
  readyAt: true,
  closedAt: true,
  cancelledBy: true,
  cancelReason: true,
  student: { select: { name: true } },
  items: { select: { name: true, isVeg: true, unitPaise: true, qty: true, linePaise: true } },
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
  ) {}

  /** active = new, preparing and ready (oldest first, most urgent on top); history = the rest. */
  async list(shopId: string, view: 'active' | 'history') {
    const active = view === 'active';
    const rows = await this.prisma.order.findMany({
      where: { shopId, status: active ? { in: [...SHOP_ACTIVE_STATUSES] } : { notIn: [...SHOP_ACTIVE_STATUSES] } },
      orderBy: { placedAt: active ? 'asc' : 'desc' },
      take: active ? 100 : 50,
      select: SHOP_ORDER,
    });
    return rows.map(toShopView);
  }

  async findOne(shopId: string, id: string) {
    const row = await this.prisma.order.findFirst({ where: { id, shopId }, select: SHOP_ORDER });
    if (!row) throw new NotFoundException('Order not found');
    return toShopView(row);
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
   * Mark Ready. TODO (photo storage step): doc 05 requires a packing photo before Ready
   * [Approved]. Until photo upload exists this is allowed without one.
   */
  async ready(shopId: string, userId: string, id: string) {
    await this.status.change({ orderId: id, shopId, to: 'ready', actor: 'shop', actorId: userId });
    return this.findOne(shopId, id);
  }
}

function toShopView(o: ShopOrderRow) {
  const { student, ...rest } = o;
  return {
    ...rest,
    studentFirstName: student.name?.split(' ')[0] ?? 'Student',
    /** New orders: the shop must answer before this time or the order expires. */
    answerBy: o.status === 'placed' ? new Date(o.placedAt.getTime() + NO_ANSWER_MS) : null,
    /** Accepted orders: when the food should be ready. */
    readyBy:
      o.acceptedAt && o.prepMin ? new Date(o.acceptedAt.getTime() + o.prepMin * 60_000) : null,
  };
}
