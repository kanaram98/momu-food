import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  calculateBill,
  codAllowed,
  formatRupees,
  distanceMeters,
  FINAL_STATUSES,
  MAX_DELIVERY_METERS,
  ORDER_RULES,
  roadMeters,
  SHOP_ACTIVE_STATUSES,
  type LatLng,
  type PlaceOrderInput,
  type QuoteInput,
} from '@momu/shared';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ZonesService } from '../places/zones.service';
import { ProfileService } from '../profile/profile.service';
import { deliveryCodeFor, deliveryCodeHash, shownDeliveryCode } from './delivery-code';
import { nextOrderNo } from './order-number';
import { OrderStatusService } from './order-status.service';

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
  deliveryOtpHash: true, // read only to show the code again; never sent to the app
} satisfies Prisma.OrderSelect;

type StudentOrderRow = Prisma.OrderGetPayload<{ select: typeof STUDENT_ORDER }>;

/** Where the order goes: copied onto the order so later address edits don't change it. */
interface Drop {
  addressId: string | null;
  snapshot: { label?: string; line: string; landmark?: string; riderNote?: string; pin: LatLng };
  pin: LatLng;
}

/** One thing that stops the order. `status` is the HTTP error used when placing. */
interface Problem {
  code: string;
  message: string;
  status: 400 | 409;
}

const NOT_FINISHED = { notIn: [...FINAL_STATUSES] };

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly status: OrderStatusService,
    private readonly zones: ZonesService,
    private readonly profile: ProfileService,
  ) {}

  /**
   * The cart checked against the live menu (doc 01 S-CART-02, 03). The app shows this bill and
   * these problems before the student taps "Place order". Nothing is saved.
   */
  async quote(studentId: string, input: QuoteInput) {
    const check = await this.check(studentId, input, null);
    return {
      shop: { id: check.shop.id, name: check.shop.name },
      lines: check.lines.map((l) => ({
        menuItemId: l.menuItemId,
        name: l.name,
        isVeg: l.isVeg,
        unitPaise: l.unitPaise,
        qty: l.qty,
        linePaise: l.linePaise,
        /** null = can be ordered; otherwise why not. */
        unavailable: l.unavailable,
      })),
      bill: check.bill,
      cod: check.cod,
      tripMeters: check.tripMeters,
      problems: check.problems.map(({ code, message }) => ({ code, message })),
      canPlace: check.problems.length === 0,
    };
  }

  /**
   * Student places an order. Prices always come from the database, never from the app,
   * so nobody can send "thali = ₹1".
   */
  async place(studentId: string, input: PlaceOrderInput) {
    // Double tap on "Place order" sends the same key: give back the first order.
    const already = await this.findByKey(studentId, input.idempotencyKey);
    if (already) return already;

    const me = await this.profile.get(studentId);
    if (me.needsSetup) throw new ForbiddenException('Finish your profile before ordering');

    const drop = input.addressId
      ? await this.savedDrop(studentId, input.addressId)
      : this.typedDrop(input.drop!);
    const check = await this.check(studentId, input, drop);

    const first = check.problems[0];
    if (first) {
      throw first.status === 400 ? new BadRequestException(first.message) : new ConflictException(first.message);
    }
    // The student saw one total and the bill is now different (price or fee change): ask again.
    if (input.expectedTotalPaise !== undefined && input.expectedTotalPaise !== check.bill.total) {
      throw new ConflictException('Prices changed since you opened the cart. Please check the new total');
    }

    const { shop, bill } = check;
    try {
      const order = await this.prisma.$transaction(async (tx) => {
        const orderNo = await nextOrderNo(tx);
        return tx.order.create({
          data: {
            orderNo,
            studentId,
            shopId: shop.id,
            addressId: drop.addressId,
            paymentMethod: 'cod',
            paymentStatus: 'cod_due',
            dropSnapshot: drop.snapshot as unknown as Prisma.InputJsonObject,
            dropLat: drop.pin.lat,
            dropLng: drop.pin.lng,
            tripMeters: check.tripMeters,
            idempotencyKey: input.idempotencyKey,
            // Student tells the code to the rider at the gate. Only its hash is kept (doc 05).
            deliveryOtpHash: deliveryCodeHash(orderNo, deliveryCodeFor(orderNo)),
            studentNote: input.note || null,
            itemsPaise: bill.food,
            packagingPaise: bill.packaging,
            gstFoodPaise: bill.foodGst,
            deliveryFeePaise: bill.deliveryFee,
            deliveryGstPaise: bill.deliveryGst,
            platformFeePaise: bill.platformFee,
            platformGstPaise: bill.platformGst,
            grandTotalPaise: bill.total,
            items: {
              create: check.lines.map((l) => ({
                menuItemId: l.menuItemId,
                name: l.name,
                isVeg: l.isVeg,
                unitPaise: l.unitPaise,
                qty: l.qty,
                linePaise: l.linePaise,
              })),
            },
            events: {
              create: { toStatus: 'placed', event: 'status', actorType: 'student', actorId: studentId },
            },
          },
          select: STUDENT_ORDER,
        });
      });
      return this.forStudent(order);
    } catch (e) {
      // Two taps arrived at the same moment: the second one hits the unique key.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const first = await this.findByKey(studentId, input.idempotencyKey);
        if (first) return first;
      }
      throw e;
    }
  }

  async listMine(studentId: string) {
    const rows = await this.prisma.order.findMany({
      where: { studentId },
      orderBy: { placedAt: 'desc' },
      take: 50,
      select: STUDENT_ORDER,
    });
    return rows.map((o) => this.forStudent(o));
  }

  async findMine(studentId: string, id: string) {
    const order = await this.prisma.order.findFirst({ where: { id, studentId }, select: STUDENT_ORDER });
    if (!order) throw new NotFoundException('Order not found');
    return this.forStudent(order);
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

  // ---------- the checks shared by quote and place ----------

  private async check(
    studentId: string,
    input: QuoteInput,
    knownDrop: Drop | null, // place() has already loaded it
  ) {
    const problems: Problem[] = [];
    const add = (code: string, message: string, status: 400 | 409 = 409) => problems.push({ code, message, status });

    const shop = await this.prisma.shop.findUnique({ where: { id: input.shopId } });
    if (!shop || shop.status !== 'active') throw new NotFoundException('Shop not found');
    if (!shop.isOpen) add('shop_closed', `${shop.name} is closed right now`);
    else if (shop.maxOpenOrders) {
      const open = await this.prisma.order.count({
        where: { shopId: shop.id, status: { in: [...SHOP_ACTIVE_STATUSES] } },
      });
      if (open >= shop.maxOpenOrders) add('shop_full', `${shop.name} has too many orders right now. Try again soon`);
    }

    // Items: checked one by one so the cart can say which one to remove.
    const menu = await this.prisma.menuItem.findMany({
      where: { id: { in: input.items.map((i) => i.menuItemId) }, shopId: shop.id },
      include: { category: { select: { active: true } } },
    });
    const lines = input.items.map((i) => {
      const m = menu.find((x) => x.id === i.menuItemId);
      const unavailable: 'removed' | 'out_of_stock' | null =
        !m || !m.active || !m.category.active ? 'removed' : !m.inStock ? 'out_of_stock' : null;
      return {
        menuItemId: i.menuItemId,
        name: m?.name ?? 'Item no longer on the menu',
        isVeg: m?.isVeg ?? false,
        unitPaise: m?.pricePaise ?? 0,
        qty: i.qty,
        linePaise: (m?.pricePaise ?? 0) * i.qty,
        unavailable,
      };
    });
    const gone = lines.filter((l) => l.unavailable === 'removed');
    const out = lines.filter((l) => l.unavailable === 'out_of_stock');
    if (gone.length) add('item_removed', 'Some items are no longer on the menu. Remove them to continue', 400);
    if (out.length) add('out_of_stock', `Out of stock: ${out.map((l) => l.name).join(', ')}`);

    // The bill counts only what can be ordered, so the student sees the real total.
    const ok = lines.filter((l) => !l.unavailable);
    const bill = calculateBill({
      items: ok.map((l) => ({ price: l.unitPaise, qty: l.qty })),
      packaging: shop.packagingPaise,
    });
    if (bill.total > ORDER_RULES.maxOrderValue) {
      add('too_much', `One order can be up to ${formatRupees(ORDER_RULES.maxOrderValue)}. Remove some items`);
    }

    // Where it goes: inside a service area and within 10 km of this shop.
    let tripMeters: number | null = null;
    const drop = knownDrop ?? (input.addressId ? await this.savedDrop(studentId, input.addressId) : null);
    if (drop) {
      if (!(await this.zones.covers(drop.pin))) add('no_zone', "Sorry, we don't deliver to this address yet", 400);
      const shopPoint = shop.lat != null && shop.lng != null ? { lat: shop.lat, lng: shop.lng } : null;
      if (shopPoint) {
        if (distanceMeters(shopPoint, drop.pin) > MAX_DELIVERY_METERS) {
          add('too_far', `This address is too far from ${shop.name}. Momu delivers within 10 km`, 400);
        }
        tripMeters = roadMeters(shopPoint, drop.pin);
      }
    }

    // The student's own limits.
    const [active, delivered] = await Promise.all([
      this.prisma.order.count({ where: { studentId, status: NOT_FINISHED } }),
      this.prisma.order.count({ where: { studentId, status: 'delivered' } }),
    ]);
    if (active >= ORDER_RULES.maxActiveOrders) {
      add('too_many_active', `You already have ${active} orders on the way. Wait for one to arrive`);
    }
    const cod = codAllowed(delivered, bill.total);
    if (!cod.allowed) add('cod_limit', cod.reason);

    return { shop, lines, bill, cod, tripMeters, problems };
  }

  /** The student's own saved address, copied as it is now. */
  private async savedDrop(studentId: string, addressId: string): Promise<Drop> {
    const a = await this.prisma.address.findFirst({ where: { id: addressId, userId: studentId, active: true } });
    if (!a) throw new NotFoundException('Address not found. Choose another address');
    const pin = { lat: a.lat, lng: a.lng };
    return {
      addressId: a.id,
      pin,
      snapshot: {
        label: a.label,
        line: a.addressLine,
        landmark: a.landmark ?? undefined,
        riderNote: a.note ?? undefined,
        pin,
      },
    };
  }

  /** A typed address (test scripts). */
  private typedDrop(drop: NonNullable<PlaceOrderInput['drop']>): Drop {
    return { addressId: null, pin: drop.pin, snapshot: drop };
  }

  /** Adds the delivery code while the order is still on its way; hides the stored hash. */
  private forStudent(order: StudentOrderRow) {
    const { deliveryOtpHash, ...rest } = order;
    const live = !FINAL_STATUSES.includes(order.status);
    const deliveryCode = live && deliveryOtpHash ? shownDeliveryCode(order.orderNo, deliveryOtpHash) : null;
    return { ...rest, deliveryCode };
  }

  private async findByKey(studentId: string, idempotencyKey: string) {
    const order = await this.prisma.order.findUnique({
      where: { studentId_idempotencyKey: { studentId, idempotencyKey } },
      select: STUDENT_ORDER,
    });
    return order ? this.forStudent(order) : null;
  }
}
