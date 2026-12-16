import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  applyDuesAndCredit,
  calculateBill,
  checkOptions,
  complaintOpenUntil,
  codAllowed,
  estimateDelivery,
  formatRupees,
  distanceMeters,
  FINAL_STATUSES,
  MAX_DELIVERY_METERS,
  minutesAway,
  ORDER_RULES,
  riderSpot,
  roadMeters,
  SHOP_ACTIVE_STATUSES,
  STUDENT_CANCEL_REASONS,
  type ChosenOption,
  type LatLng,
  type PlaceOrderInput,
  type QuoteInput,
  type StudentCancelReason,
} from '@momu/shared';
import { Prisma } from '../generated/prisma/client';
import { OPTION_GROUPS } from '../partner/partner-shop.service';
import { PrismaService } from '../prisma/prisma.service';
import { ZonesService } from '../places/zones.service';
import { ProfileService } from '../profile/profile.service';
import { WalletService } from '../wallet/wallet.service';
import { LedgerService } from '../ledger/ledger.service';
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
  dropLat: true,
  dropLng: true,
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
  duesPaise: true,
  creditUsedPaise: true,
  grandTotalPaise: true,
  placedAt: true,
  acceptedAt: true,
  readyAt: true,
  riderAssignedAt: true,
  riderAtShopAt: true,
  pickedAt: true,
  arrivedAt: true,
  deliveredAt: true,
  closedAt: true,
  promisedAt: true,
  extraPrepMin: true,
  changeAskedAt: true,
  cancelledBy: true,
  cancelReason: true,
  shop: { select: { id: true, name: true, lat: true, lng: true } },
  rider: {
    select: { code: true, lastLat: true, lastLng: true, lastSeenAt: true, user: { select: { name: true, phone: true } } },
  },
  items: {
    orderBy: { id: 'asc' },
    select: {
      id: true,
      menuItemId: true,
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
  deliveryOtpHash: true, // read only to show the code again; never sent to the app
  /** Credit added because of this order: late delivery, complaint refund, credit given back. */
  credits: {
    where: { amountPaise: { gt: 0 } },
    orderBy: { createdAt: 'asc' },
    select: { kind: true, amountPaise: true, note: true, createdAt: true },
  },
  /** The latest complaint (one open at a time, S-HELP-01). */
  complaints: {
    orderBy: { createdAt: 'desc' },
    take: 1,
    select: {
      id: true,
      type: true,
      text: true,
      itemIds: true,
      status: true,
      refundPaise: true,
      refundTo: true,
      decisionNote: true,
      decidedAt: true,
      createdAt: true,
      photoFileId: true,
    },
  },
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
    private readonly wallet: WalletService,
    private readonly ledger: LedgerService,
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
        /** The option ids sent, so the app can match the line to its cart line. */
        optionIds: l.optionIds,
        options: l.options.map((o) => ({ group: o.group, name: o.name, pricePaise: o.pricePaise })),
        name: l.name,
        isVeg: l.isVeg,
        unitPaise: l.unitPaise,
        qty: l.qty,
        linePaise: l.linePaise,
        /** null = can be ordered; otherwise why not. */
        unavailable: l.unavailable,
        optionsProblem: l.optionsProblem,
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
    const now = new Date();
    // The latest time told to the student; after it the app says "Running late" (S-ORD-03).
    const busyExtraMin = shop.busyUntil && shop.busyUntil > new Date() ? shop.busyExtraMin : 0;
    const promise = estimateDelivery({ prepMin: shop.avgPrepMin, roadMeters: check.tripMeters ?? 0, busyExtraMin });
    const promisedAt = new Date(Date.now() + promise.maxMin * 60_000);
    try {
      const order = await this.prisma.$transaction(async (tx) => {
        // Dues and credit read again under a lock: two orders at once can't spend the same credit.
        await this.wallet.lockStudent(tx, studentId);
        const dues = await this.wallet.openDues(studentId, tx);
        const pay = applyDuesAndCredit(
          bill.subtotal,
          dues.reduce((sum, d) => sum + d.amountPaise, 0),
          await this.wallet.balance(studentId, tx),
          input.useCredit,
        );
        if (pay.total !== bill.total) {
          throw new ConflictException('Your Momu credit or dues just changed. Please check the new total');
        }
        const orderNo = await nextOrderNo(tx);
        const created = await tx.order.create({
          data: {
            orderNo,
            studentId,
            shopId: shop.id,
            commissionBp: shop.commissionBp,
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
            duesPaise: pay.dues,
            creditUsedPaise: pay.creditUsed,
            grandTotalPaise: pay.total,
            promisedAt,
            items: {
              create: check.lines.map((l) => ({
                menuItemId: l.menuItemId,
                name: l.name,
                isVeg: l.isVeg,
                unitPaise: l.unitPaise,
                qty: l.qty,
                linePaise: l.linePaise,
                options: l.options as unknown as Prisma.InputJsonArray,
              })),
            },
            events: {
              create: { toStatus: 'placed', event: 'status', actorType: 'student', actorId: studentId },
            },
          },
          select: STUDENT_ORDER,
        });
        if (dues.length) {
          await tx.studentDue.updateMany({
            where: { id: { in: dues.map((d) => d.id) }, settledAt: null },
            data: { settledAt: now, paidOrderId: created.id },
          });
        }
        if (pay.creditUsed > 0) {
          await this.wallet.add(tx, {
            userId: studentId,
            kind: 'used',
            amountPaise: -pay.creditUsed,
            orderId: created.id,
            note: `Used on order ${orderNo}`,
          });
        }
        return created;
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

  /**
   * Cancel (doc 01 S-ORD-04). Free until the shop accepts. After that, until the rider picks
   * the food up, the student must give a reason and owes a fee (ORDER_RULES.cancelFeeAfterAccept,
   * [Proposal]); it is kept as a due and shown in Account. No fee while the shop is asking
   * about an out-of-stock item: that is the shop's problem, not the student's.
   */
  async cancelMine(studentId: string, id: string, reason?: StudentCancelReason) {
    const order = await this.prisma.order.findFirst({
      where: { id, studentId },
      select: { status: true, changeAskedAt: true, orderNo: true, shopId: true, shop: { select: { name: true } } },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status === 'placed') {
      await this.status.change({
        orderId: id,
        to: 'cancelled',
        actor: 'student',
        actorId: studentId,
        set: { cancelledBy: 'student', cancelReason: reason ? STUDENT_CANCEL_REASONS[reason] : 'Cancelled by student' },
      });
      return this.findMine(studentId, id);
    }
    if (order.status !== 'accepted' && order.status !== 'ready') {
      throw new ConflictException('The rider has your food now, so the order can’t be cancelled');
    }
    if (!reason) throw new BadRequestException('Choose a reason to cancel');
    const fee = order.changeAskedAt ? 0 : ORDER_RULES.cancelFeeAfterAccept;
    await this.status.change({
      orderId: id,
      to: 'cancelled',
      actor: 'student',
      actorId: studentId,
      set: { cancelledBy: 'student', cancelReason: STUDENT_CANCEL_REASONS[reason] },
      data: { reason, feePaise: fee },
    });
    if (fee > 0) {
      // The fee is owed to the shop (it had started cooking); the student pays it with their next order.
      await this.prisma.$transaction(async (tx) => {
        await tx.studentDue.create({
          data: { userId: studentId, orderId: id, amountPaise: fee, reason: 'Cancelled after the shop accepted' },
        });
        await this.ledger.fee(tx, {
          type: 'cancel_fee',
          studentId,
          shopId: order.shopId,
          orderId: id,
          amountPaise: fee,
          note: `Order ${order.orderNo} cancelled after the shop accepted`,
        });
      });
    }
    return this.findMine(studentId, id);
  }

  /**
   * The shop asked to remove out-of-stock items (doc 01 S-ORD-05). approve = keep the order
   * without them (the bill is worked out again); refuse = cancel, with no fee for the student
   * and not counted against them.
   */
  async answerChange(studentId: string, id: string, approve: boolean) {
    const o = await this.prisma.order.findFirst({
      where: { id, studentId },
      select: {
        status: true,
        changeAskedAt: true,
        orderNo: true,
        duesPaise: true,
        creditUsedPaise: true,
        shop: { select: { packagingPaise: true } },
        items: { select: { id: true, unitPaise: true, qty: true, removeAsked: true, removedAt: true } },
      },
    });
    if (!o) throw new NotFoundException('Order not found');
    if (o.status !== 'accepted' || !o.changeAskedAt) throw new ConflictException('Nothing to answer on this order');

    if (!approve) {
      await this.status.change({
        orderId: id,
        to: 'cancelled',
        actor: 'student',
        actorId: studentId,
        set: { cancelledBy: 'shop', cancelReason: 'Item out of stock: you chose to cancel', changeAskedAt: null },
        data: { itemChange: 'refused' },
      });
      return this.findMine(studentId, id);
    }

    const keep = o.items.filter((i) => !i.removedAt && !i.removeAsked);
    const bill = calculateBill({ items: keep.map((i) => ({ price: i.unitPaise, qty: i.qty })), packaging: o.shop.packagingPaise });
    // Dues stay on the order; credit covers at most the new, smaller total (the rest comes back).
    const pay = applyDuesAndCredit(bill.total, o.duesPaise, o.creditUsedPaise);
    const creditBack = o.creditUsedPaise - pay.creditUsed;
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const done = await tx.order.updateMany({
        where: { id, status: 'accepted', changeAskedAt: { not: null } },
        data: {
          changeAskedAt: null,
          itemsPaise: bill.food,
          packagingPaise: bill.packaging,
          gstFoodPaise: bill.foodGst,
          deliveryFeePaise: bill.deliveryFee,
          deliveryGstPaise: bill.deliveryGst,
          platformFeePaise: bill.platformFee,
          platformGstPaise: bill.platformGst,
          creditUsedPaise: pay.creditUsed,
          grandTotalPaise: pay.total,
        },
      });
      if (done.count !== 1) throw new ConflictException('This order was just changed. Refresh and try again');
      if (creditBack > 0) {
        await this.wallet.add(tx, {
          userId: studentId,
          kind: 'given_back',
          amountPaise: creditBack,
          orderId: id,
          note: `Order ${o.orderNo} got smaller: credit given back`,
        });
      }
      await tx.orderItem.updateMany({ where: { orderId: id, removeAsked: true, removedAt: null }, data: { removedAt: now } });
      await tx.orderEvent.create({
        data: { orderId: id, event: 'item_change_answered', actorType: 'student', actorId: studentId, data: { approve: true } },
      });
    });
    return this.findMine(studentId, id);
  }

  /** The student tapped "Call rider": kept on the order timeline (doc 01 S-ORD-03). */
  async callRider(studentId: string, id: string) {
    const o = await this.prisma.order.findFirst({ where: { id, studentId }, select: { riderId: true } });
    if (!o?.riderId) throw new NotFoundException('No rider on this order yet');
    await this.prisma.orderEvent.create({
      data: { orderId: id, event: 'call', actorType: 'student', actorId: studentId, data: { to: 'rider' } },
    });
    return { ok: true };
  }

  // ---------- the checks shared by quote and place ----------

  private async check(
    studentId: string,
    input: QuoteInput,
    knownDrop: Drop | null, // place() has already loaded it
  ) {
    const problems: Problem[] = [];
    const add = (code: string, message: string, status: 400 | 409 = 409) => problems.push({ code, message, status });

    // A paused account can look around but not order (doc 01 S-AUTH-05).
    const me = await this.prisma.user.findUnique({ where: { id: studentId }, select: { status: true, statusReason: true } });
    if (me && me.status !== 'active') {
      add('account_paused', me.statusReason ? `Your account is paused: ${me.statusReason}` : 'Your account is paused. Contact Momu to order again');
    }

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
      include: { category: { select: { active: true } }, optionGroups: OPTION_GROUPS },
    });
    const lines = input.items.map((i) => {
      const m = menu.find((x) => x.id === i.menuItemId);
      const picked = m ? checkOptions(m.optionGroups, i.options) : null;
      const unavailable: 'removed' | 'out_of_stock' | 'options' | null =
        !m || !m.active || !m.category.active ? 'removed' : !m.inStock ? 'out_of_stock' : picked && !picked.ok ? 'options' : null;
      const options: ChosenOption[] = picked?.ok ? picked.chosen : [];
      const unit = (m?.pricePaise ?? 0) + (picked?.ok ? picked.extraPaise : 0);
      return {
        menuItemId: i.menuItemId,
        optionIds: i.options,
        options,
        name: m?.name ?? 'Item no longer on the menu',
        isVeg: m?.isVeg ?? false,
        unitPaise: unit,
        qty: i.qty,
        linePaise: unit * i.qty,
        unavailable,
        optionsProblem: picked && !picked.ok ? picked.message : null,
      };
    });
    const gone = lines.filter((l) => l.unavailable === 'removed');
    const out = lines.filter((l) => l.unavailable === 'out_of_stock');
    if (gone.length) add('item_removed', 'Some items are no longer on the menu. Remove them to continue', 400);
    if (out.length) add('out_of_stock', `Out of stock: ${out.map((l) => l.name).join(', ')}`);
    const badOptions = lines.find((l) => l.unavailable === 'options');
    if (badOptions) add('options', `${badOptions.name}: ${badOptions.optionsProblem}`, 400);

    // The bill counts only what can be ordered, so the student sees the real total.
    const ok = lines.filter((l) => !l.unavailable);
    const food = calculateBill({
      items: ok.map((l) => ({ price: l.unitPaise, qty: l.qty })),
      packaging: shop.packagingPaise,
    });
    // Old fees are added and Momu credit taken off (S-CART-05).
    const [dues, creditBalance] = await Promise.all([this.wallet.openDues(studentId), this.wallet.balance(studentId)]);
    const pay = applyDuesAndCredit(food.total, dues.reduce((sum, d) => sum + d.amountPaise, 0), creditBalance, input.useCredit);
    const bill = {
      ...food,
      /** Food, packaging, fees and GST: before dues and credit. */
      subtotal: food.total,
      dues: pay.dues,
      /** Why each fee is owed, shown under the dues line. */
      duesLines: dues.map((d) => ({ reason: d.reason, amountPaise: d.amountPaise })),
      creditUsed: pay.creditUsed,
      creditBalance,
      /** What the student pays. */
      total: pay.total,
    };
    if (food.total > ORDER_RULES.maxOrderValue) {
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
    const [active, delivered, refusals] = await Promise.all([
      this.prisma.order.count({ where: { studentId, status: NOT_FINISHED } }),
      this.prisma.order.count({ where: { studentId, status: 'delivered' } }),
      // Cash orders the student couldn't be reached for (S-ORD-07): cash on delivery goes off.
      this.prisma.order.count({ where: { studentId, status: 'undelivered', paymentMethod: 'cod' } }),
    ]);
    if (active >= ORDER_RULES.maxActiveOrders) {
      add('too_many_active', `You already have ${active} orders on the way. Wait for one to arrive`);
    }
    const cod = codAllowed(delivered, bill.total, refusals);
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
    const { deliveryOtpHash, rider, complaints, ...rest } = order;
    const live = !FINAL_STATUSES.includes(order.status);
    const complaint = complaints[0] ?? null;
    const complaintUntil = order.status === 'delivered' && order.deliveredAt ? complaintOpenUntil(order.deliveredAt) : null;
    const deliveryCode = live && deliveryOtpHash ? shownDeliveryCode(order.orderNo, deliveryOtpHash) : null;
    const now = Date.now();
    return {
      ...rest,
      items: order.items.map((i) => ({ ...i, options: (i.options ?? []) as unknown as ChosenOption[] })),
      deliveryCode,
      /** The rider, with a phone to call, only while the order is on its way (S-ORD-03). */
      rider:
        live && rider
          ? { name: rider.user.name?.split(' ')[0] ?? rider.code, phone: rider.user.phone, code: rider.code, ...riderOnMap(order) }
          : null,
      /** Past the time promised at order time (S-ORD-03 "Running late"). */
      late: live && !!order.promisedAt && order.promisedAt.getTime() < now,
      complaint: complaint
        ? { ...complaint, itemIds: (complaint.itemIds ?? []) as string[], hasPhoto: !!complaint.photoFileId, photoFileId: undefined }
        : null,
      /** A complaint can be raised until then (30 minutes after delivery, S-HELP-01). */
      complaintOpenUntil: complaintUntil,
      canComplain: !!complaintUntil && complaintUntil.getTime() > Date.now() && complaint?.status !== 'open',
      /** The student must answer the shop's item change before this (S-ORD-05). */
      changeAnswerBy: order.changeAskedAt
        ? new Date(order.changeAskedAt.getTime() + ORDER_RULES.itemChangeAnswerMin * 60_000)
        : null,
      /** What cancelling now costs; null = can't cancel now. */
      cancelFeePaise:
        order.status === 'placed'
          ? 0
          : order.status === 'accepted' || order.status === 'ready'
            ? order.changeAskedAt
              ? 0
              : ORDER_RULES.cancelFeeAfterAccept
            : null,
    };
  }

  private async findByKey(studentId: string, idempotencyKey: string) {
    const order = await this.prisma.order.findUnique({
      where: { studentId_idempotencyKey: { studentId, idempotencyKey } },
      select: STUDENT_ORDER,
    });
    return order ? this.forStudent(order) : null;
  }
}

/**
 * The rider on the student's live map while the order is on its way: going to the shop, then
 * coming to the student. Minutes to the shop before pick up, to the student's pin after. The
 * place is shared only during the order, never after it ends.
 */
function riderOnMap(order: StudentOrderRow) {
  const spot = order.rider ? riderSpot(order.rider) : null;
  if (!spot) return { location: null, goingTo: null, etaMin: null };
  const picked = order.status === 'picked_up';
  const shop = order.shop.lat != null && order.shop.lng != null ? { lat: order.shop.lat, lng: order.shop.lng } : null;
  const drop = order.dropLat != null && order.dropLng != null ? { lat: order.dropLat, lng: order.dropLng } : null;
  const target = picked ? (order.arrivedAt ? null : drop) : order.riderAtShopAt ? null : shop;
  return {
    location: { lat: spot.lat, lng: spot.lng, at: spot.at },
    goingTo: picked ? ('you' as const) : ('shop' as const),
    etaMin: target ? minutesAway(spot, target) : null,
  };
}
