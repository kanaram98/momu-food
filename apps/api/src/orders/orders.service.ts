import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { calculateBill, distanceMeters, roadMeters, SHOP_ACTIVE_STATUSES, type PlaceOrderInput } from '@momu/shared';
import { Prisma } from '../generated/prisma/client';
import { digits, sha256 } from '../common/hash';
import { PrismaService } from '../prisma/prisma.service';
import { nextOrderNo } from './order-number';
import { OrderStatusService } from './order-status.service';

/** Momu delivers within about 10 km of a shop (doc 00: the 10 km area around Achrol). */
const MAX_DROP_METERS = 10_000;

/** What the student app sees about an order. */
const STUDENT_ORDER = {
  id: true,
  orderNo: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  dropSnapshot: true,
  tripMeters: true,
  studentNote: true,
  prepMin: true,
  itemsPaise: true,
  packagingPaise: true,
  gstFoodPaise: true,
  deliveryFeePaise: true,
  deliveryGstPaise: true,
  platformFeePaise: true,
  platformGstPaise: true,
  grandTotalPaise: true,
  placedAt: true,
  acceptedAt: true,
  readyAt: true,
  closedAt: true,
  cancelReason: true,
  shop: { select: { id: true, name: true } },
  items: { select: { name: true, isVeg: true, unitPaise: true, qty: true, linePaise: true } },
} satisfies Prisma.OrderSelect;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly status: OrderStatusService,
  ) {}

  /**
   * Student places an order. Prices always come from the database, never from the app,
   * so nobody can send "thali = ₹1".
   */
  async place(studentId: string, input: PlaceOrderInput) {
    // Double tap on "Place order" sends the same key: give back the first order.
    const already = await this.findByKey(studentId, input.idempotencyKey);
    if (already) return already;

    const shop = await this.prisma.shop.findUnique({ where: { id: input.shopId } });
    if (!shop || shop.status !== 'active') throw new NotFoundException('Shop not found');
    if (!shop.isOpen) throw new ConflictException(`${shop.name} is closed right now`);

    if (shop.maxOpenOrders) {
      const open = await this.prisma.order.count({
        where: { shopId: shop.id, status: { in: [...SHOP_ACTIVE_STATUSES] } },
      });
      if (open >= shop.maxOpenOrders) {
        throw new ConflictException(`${shop.name} has too many orders right now. Try again soon`);
      }
    }

    // Distance from the shop to the student's pin: used for rider pay and offers.
    const pin = input.drop.pin;
    const shopPoint = shop.lat != null && shop.lng != null ? { lat: shop.lat, lng: shop.lng } : null;
    if (shopPoint && distanceMeters(shopPoint, pin) > MAX_DROP_METERS) {
      throw new BadRequestException(`This address is too far from ${shop.name}. Momu delivers within 10 km`);
    }
    const tripMeters = shopPoint ? roadMeters(shopPoint, pin) : null;

    const menu = await this.prisma.menuItem.findMany({
      where: {
        id: { in: input.items.map((i) => i.menuItemId) },
        shopId: shop.id,
        active: true,
        category: { active: true },
      },
    });
    if (menu.length !== input.items.length) {
      throw new BadRequestException('Some items are no longer on the menu. Refresh your cart');
    }
    const out = menu.filter((m) => !m.inStock);
    if (out.length) {
      throw new ConflictException(`Out of stock: ${out.map((m) => m.name).join(', ')}`);
    }

    const lines = input.items.map((i) => {
      const m = menu.find((x) => x.id === i.menuItemId)!;
      return { m, qty: i.qty, line: m.pricePaise * i.qty };
    });
    const bill = calculateBill({
      items: lines.map((l) => ({ price: l.m.pricePaise, qty: l.qty })),
      packaging: shop.packagingPaise,
    });
    const deliveryCode = digits(4); // student tells this to the rider at the gate

    try {
      const order = await this.prisma.$transaction(async (tx) => {
        const orderNo = await nextOrderNo(tx);
        return tx.order.create({
          data: {
            orderNo,
            studentId,
            shopId: shop.id,
            paymentMethod: 'cod',
            paymentStatus: 'cod_due',
            dropSnapshot: input.drop,
            dropLat: pin.lat,
            dropLng: pin.lng,
            tripMeters,
            idempotencyKey: input.idempotencyKey,
            deliveryOtpHash: sha256(`${orderNo}:${deliveryCode}`),
            studentNote: input.note,
            itemsPaise: bill.food,
            packagingPaise: bill.packaging,
            gstFoodPaise: bill.foodGst,
            deliveryFeePaise: bill.deliveryFee,
            deliveryGstPaise: bill.deliveryGst,
            platformFeePaise: bill.platformFee,
            platformGstPaise: bill.platformGst,
            grandTotalPaise: bill.total,
            items: {
              create: lines.map((l) => ({
                menuItemId: l.m.id,
                name: l.m.name,
                isVeg: l.m.isVeg,
                unitPaise: l.m.pricePaise,
                qty: l.qty,
                linePaise: l.line,
              })),
            },
            events: {
              create: { toStatus: 'placed', event: 'status', actorType: 'student', actorId: studentId },
            },
          },
          select: STUDENT_ORDER,
        });
      });
      // The code is shown once here; only its hash is kept (doc 05).
      return { ...order, deliveryCode };
    } catch (e) {
      // Two taps arrived at the same moment: the second one hits the unique key.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const first = await this.findByKey(studentId, input.idempotencyKey);
        if (first) return first;
      }
      throw e;
    }
  }

  listMine(studentId: string) {
    return this.prisma.order.findMany({
      where: { studentId },
      orderBy: { placedAt: 'desc' },
      take: 50,
      select: STUDENT_ORDER,
    });
  }

  async findMine(studentId: string, id: string) {
    const order = await this.prisma.order.findFirst({ where: { id, studentId }, select: STUDENT_ORDER });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  /** Free cancel while the shop hasn't accepted yet. Later cancels have fees ([Proposal]). */
  async cancelMine(studentId: string, id: string) {
    const order = await this.prisma.order.findFirst({ where: { id, studentId }, select: { status: true } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== 'placed') {
      throw new ConflictException('The shop has already accepted this order. Please contact Momu support');
    }
    await this.status.change({
      orderId: id,
      to: 'cancelled',
      actor: 'student',
      actorId: studentId,
      set: { cancelledBy: 'student', cancelReason: 'Cancelled by student' },
    });
    return this.findMine(studentId, id);
  }

  private findByKey(studentId: string, idempotencyKey: string) {
    return this.prisma.order.findUnique({
      where: { studentId_idempotencyKey: { studentId, idempotencyKey } },
      select: STUDENT_ORDER,
    });
  }
}
