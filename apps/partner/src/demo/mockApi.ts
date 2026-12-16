/**
 * Fake API for the shareable demo build only (vite build --mode demo).
 * Same routes and rules as apps/api/src/partner, but the data lives in this browser tab:
 * nothing is saved and every visitor gets their own copy. All names and numbers are samples.
 */
import {
  acceptOrderSchema,
  BIG_APP_COMMISSION_BP,
  COMMISSION_DEFAULT_BP,
  commissionOn,
  earningsQuerySchema,
  startOfIndiaDay,
  startOfIndiaMonth,
  startOfIndiaWeek,
  canMoveOrder,
  categoryCreateSchema,
  categoryOrderSchema,
  categoryUpdateSchema,
  itemOptionsSchema,
  itemCreateSchema,
  itemUpdateSchema,
  otpRequestSchema,
  otpVerifySchema,
  problemReportSchema,
  rejectOrderSchema,
  removeItemsSchema,
  shopProfileSchema,
  shopStatusSchema,
  stockSchema,
  SHOP_ACTIVE_STATUSES,
  type OrderStatus,
} from '@momu/shared';
import type { ZodType } from 'zod';
import { ApiError, type ApiOptions } from '../api';
import type { EarningsOrder, MenuCategory, MenuItem, OptionGroup, ShopEarnings, ShopMe, ShopOrder } from '../types';

const MIN = 60_000;
const id = () => crypto.randomUUID();
const rs = (r: number) => r * 100;
const iso = (ms: number) => new Date(ms).toISOString();

// ---------- Sample data ----------

type Shop = Omit<ShopMe, 'staffRole' | 'openOrders' | 'busy'> & { busyUntil: number | null; busyExtraMin: number };
type Order = ShopOrder & { shopId: string };

const shops: Shop[] = [];
const menus = new Map<string, MenuCategory[]>(); // shopId -> categories
const orders: Order[] = [];
const users = new Map<string, { shopId: string; role: 'owner' | 'staff' }>(); // phone -> link
const sessions = new Map<string, string>(); // token -> phone
const otps = new Map<string, string>(); // phone -> code
let orderNo = 40;
let lastAutoOrder = Date.now();

/** Plate size on the momo shop's plain momos, like the test server's. */
const plate = (): OptionGroup[] => [
  { id: id(), name: 'Plate', minSelect: 1, maxSelect: 1, choices: [{ id: id(), name: '6 pieces', pricePaise: 0 }, { id: id(), name: '10 pieces', pricePaise: rs(40) }] },
];

/** Sample options, like the test server's (Size on rolls, add-ons on cold coffee, plate on momos). */
const SAMPLE_OPTIONS: Record<string, () => OptionGroup[]> = {
  'Veg steamed momos': plate,
  'Veg fried momos': plate,
  'Paneer steamed momos': plate,
  'Chicken steamed momos': plate,
  'Chicken fried momos': plate,
  'Paneer roll': () => [
    { id: id(), name: 'Size', minSelect: 1, maxSelect: 1, choices: [{ id: id(), name: 'Regular', pricePaise: 0 }, { id: id(), name: 'Large', pricePaise: rs(30) }] },
  ],
  'Cold coffee': () => [
    {
      id: id(), name: 'Add-ons', minSelect: 0, maxSelect: 2,
      choices: [{ id: id(), name: 'Ice cream', pricePaise: rs(25) }, { id: id(), name: 'Chocolate syrup', pricePaise: rs(15) }],
    },
  ],
};

function addShop(name: string, addressText: string, menu: Record<string, [string, number, boolean?, boolean?][]>) {
  const shop: Shop = {
    id: id(), name, phone: '+919000000100', addressText, status: 'active', isOpen: true,
    packagingPaise: rs(15), avgPrepMin: 20, maxOpenOrders: null, busyUntil: null, busyExtraMin: 0,
    openTime: null, closeTime: null,
  };
  shops.push(shop);
  menus.set(
    shop.id,
    Object.entries(menu).map(([cat, items], i) => ({
      id: id(), name: cat, sort: i, active: true,
      items: items.map(([n, price, isVeg = true, inStock = true], j) => ({
        id: id(), name: n, description: null, pricePaise: rs(price), isVeg, inStock, sort: j,
        optionGroups: SAMPLE_OPTIONS[n]?.() ?? [],
      })),
    })),
  );
  return shop;
}

const annapurna = addShop('Annapurna Bhojnalaya', 'Near Amity Gate 2, Achrol', {
  Thali: [['Veg thali', 120], ['Special thali', 160], ['Dal baati churma', 140, true, false]],
  Rolls: [['Paneer roll', 70], ['Egg roll', 60, false, false]],
  'Sabzi and curry': [['Paneer butter masala', 150]],
  Drinks: [['Cold coffee', 60], ['Sweet lassi', 40]],
});
const chai = addShop('Shree Chai Point', 'Shop no 143, opposite UCO bank Achrol', {
  Tea: [['Special tea', 20], ['Ginger tea', 25]],
  Sandwiches: [['Corn sandwich', 80, true, false], ['Paneer sandwich', 120]],
  Drinks: [['Cold coffee', 80]],
});
users.set('+919000000011', { shopId: annapurna.id, role: 'owner' });
users.set('+919000000012', { shopId: annapurna.id, role: 'staff' });
const momo = addShop('Raghu Momo Point (Direct from home)', 'Shop 9895, opposite UCO bank, Achrol', {
  'Veg momos': [['Veg steamed momos', 60], ['Veg fried momos', 70], ['Paneer steamed momos', 80], ['Veg kurkure momos', 90], ['Veg tandoori momos', 110]],
  'Non-veg momos': [['Chicken steamed momos', 90, false], ['Chicken fried momos', 100, false], ['Chicken kurkure momos', 120, false], ['Chicken tandoori momos', 140, false], ['Chicken cheese momos', 130, false, false]],
  'Darjeeling special': [['Darjeeling veg jhol momos', 90], ['Darjeeling chicken jhol momos', 120, false], ['Veg kothey momos', 90], ['Chilli paneer momos', 110], ['Chilli chicken momos', 130, false]],
  Extras: [['Veg thukpa', 90], ['Clear veg soup', 40], ['Extra red chutney', 10], ['Extra mayo dip', 15], ['Cold drink (250 ml)', 25]],
});
users.set('+919000000021', { shopId: chai.id, role: 'owner' });
users.set('+919000000022', { shopId: momo.id, role: 'owner' });

const STUDENTS = ['Rohit', 'Priya', 'Aman', 'Sneha', 'Karan', 'Neha', 'Vikas', 'Anjali'];
const NOTES = [null, null, 'Less spicy please', 'No onion in one roll', 'Extra chutney'];
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;

function makeOrder(shopId: string, placedAt: number, status: OrderStatus = 'placed'): Order {
  const inStock = menus.get(shopId)!.flatMap((c) => c.items).filter((i) => i.inStock);
  const chosen = [...inStock].sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 3));
  const items = chosen.map((i) => {
    const qty = Math.random() < 0.3 ? 2 : 1;
    const options = i.optionGroups.flatMap((g) => (g.minSelect > 0 || Math.random() < 0.5 ? [g.choices[g.choices.length - 1]!] : []));
    const unit = i.pricePaise + options.reduce((n, c) => n + c.pricePaise, 0);
    return {
      id: id(), name: i.name, isVeg: i.isVeg, unitPaise: unit, qty, linePaise: unit * qty,
      options: options.map((c) => ({ name: c.name, pricePaise: c.pricePaise })), removeAsked: false, removedAt: null,
    };
  });
  const shop = shops.find((s) => s.id === shopId)!;
  const o: Order = {
    id: id(), shopId, orderNo: `MF-DEMO-${String(++orderNo).padStart(3, '0')}`, status, paymentMethod: Math.random() < 0.5 ? 'cod' : 'online',
    studentNote: pick(NOTES), prepMin: null, extraPrepMin: 0, itemsPaise: items.reduce((s, i) => s + i.linePaise, 0),
    packagingPaise: shop.packagingPaise, placedAt: iso(placedAt), acceptedAt: null, readyAt: null,
    riderAssignedAt: null, riderAtShopAt: null, pickedAt: null, closedAt: null, changeAskedAt: null, changeAnswerBy: null,
    cancelledBy: null, cancelReason: null, studentFirstName: pick(STUDENTS), acceptedBy: null, rider: null,
    answerBy: null, readyBy: null, items, hasPackingPhoto: false,
  };
  orders.unshift(o);
  return o;
}

// A realistic starting screen for each shop: one new, one cooking, two in history.
for (const s of [annapurna, chai]) {
  const now = Date.now();
  const done = makeOrder(s.id, now - 95 * MIN, 'rejected');
  Object.assign(done, { cancelledBy: 'shop', cancelReason: 'Too busy right now', closedAt: iso(now - 94 * MIN) });
  const missed = makeOrder(s.id, now - 60 * MIN, 'expired');
  Object.assign(missed, { cancelledBy: 'system', cancelReason: 'Shop did not answer in 3 minutes', closedAt: iso(now - 57 * MIN) });
  const cooking = makeOrder(s.id, now - 7 * MIN, 'accepted');
  Object.assign(cooking, { prepMin: 15, acceptedAt: iso(now - 6 * MIN), acceptedBy: 'Ramesh' });
  const packed = makeOrder(s.id, now - 25 * MIN, 'ready');
  Object.assign(packed, {
    prepMin: 15, acceptedAt: iso(now - 24 * MIN), readyAt: iso(now - 8 * MIN), acceptedBy: 'Ramesh',
    riderAssignedAt: iso(now - 6 * MIN), rider: { name: 'Sunil', code: 'R-01', atShop: false, etaMin: 3 },
  });
  makeOrder(s.id, now - 20_000);
}

// ---------- Helpers ----------

function check<T>(schema: ZodType<T>, body: unknown): T {
  const r = schema.safeParse(body ?? {});
  if (!r.success) {
    throw new ApiError(400, r.error.issues[0]?.message ?? 'Some fields are not valid',
      r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
  }
  return r.data;
}

/** Same time rules as the real server: unanswered orders expire after 3 minutes. */
function tick() {
  const now = Date.now();
  for (const o of orders) {
    if (o.status === 'placed' && now - new Date(o.placedAt).getTime() > 3 * MIN) {
      Object.assign(o, { status: 'expired', closedAt: iso(now), cancelledBy: 'system', cancelReason: 'Shop did not answer in 3 minutes' });
    }
  }
  for (const o of orders) {
    // The demo student says OK to a removed item after 8 seconds.
    if (o.changeAskedAt && now - new Date(o.changeAskedAt).getTime() > 8_000) {
      for (const i of o.items) if (i.removeAsked && !i.removedAt) i.removedAt = iso(now);
      o.itemsPaise = o.items.filter((i) => !i.removedAt).reduce((n, i) => n + i.linePaise, 0);
      Object.assign(o, { changeAskedAt: null, changeAnswerBy: null });
    }
    // A demo rider takes a packed order about a minute later.
    if (o.status === 'ready' && !o.rider && o.readyAt && now - new Date(o.readyAt).getTime() > MIN) {
      Object.assign(o, { riderAssignedAt: iso(now), rider: { name: pick(['Sunil', 'Vikas']), code: pick(['R-01', 'R-02']), atShop: false, etaMin: 4 } });
    }
  }
  for (const s of shops) if (s.busyUntil && s.busyUntil < now) Object.assign(s, { busyUntil: null, busyExtraMin: 0 });
}

function view(o: Order): ShopOrder {
  const { shopId: _shop, ...rest } = o;
  return {
    ...rest,
    answerBy: o.status === 'placed' ? iso(new Date(o.placedAt).getTime() + 3 * MIN) : null,
    readyBy: o.acceptedAt && o.prepMin ? iso(new Date(o.acceptedAt).getTime() + (o.prepMin + o.extraPrepMin) * MIN) : null,
    changeAnswerBy: o.changeAskedAt ? iso(new Date(o.changeAskedAt).getTime() + 3 * MIN) : null,
  };
}

function shopView(s: Shop, role: 'owner' | 'staff'): ShopMe {
  const { busyUntil, busyExtraMin, ...rest } = s;
  return {
    ...rest,
    busy: busyUntil ? { extraMin: busyExtraMin, until: iso(busyUntil) } : null,
    staffRole: role,
    openOrders: orders.filter((o) => o.shopId === s.id && SHOP_ACTIVE_STATUSES.includes(o.status)).length,
  };
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function move(o: Order, to: OrderStatus, set: Partial<Order> = {}) {
  if (!canMoveOrder(o.status, to, 'shop')) {
    throw new ApiError(409, `This order is ${o.status.replace('_', ' ')}; it can't be changed to ${to.replace('_', ' ')}`);
  }
  Object.assign(o, set, { status: to });
}

// ---------- Routes ----------

export async function mockApi(path: string, options: ApiOptions, token: string | null): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 120)); // feel like a network
  tick();
  const method = options.method ?? 'GET';
  const body = options.body;
  const [route, query = ''] = path.split('?');
  const r = `${method} ${route}`;

  // --- Login (no token needed)
  if (r === 'POST /auth/otp/request') {
    const { phone } = check(otpRequestSchema, body);
    if (!users.has(phone)) throw new ApiError(403, 'This number is not registered for a shop. Call Momu to join');
    const code = String(Math.floor(100000 + Math.random() * 900000));
    otps.set(phone, code);
    return { sent: true, expiresInSec: 300, demoCode: code };
  }
  if (r === 'POST /auth/otp/verify') {
    const { phone, code } = check(otpVerifySchema, body);
    if (!otps.has(phone)) throw new ApiError(401, 'OTP expired. Ask for a new one');
    if (otps.get(phone) !== code) throw new ApiError(401, 'Wrong OTP. Try again');
    otps.delete(phone);
    const t = id();
    sessions.set(t, phone);
    return { token: t, user: { id: phone, name: null, role: 'shop_owner' } };
  }

  // --- Everything else needs a login
  const phone = token ? sessions.get(token) : undefined;
  if (!phone) throw new ApiError(401, 'Please log in');
  const link = users.get(phone)!;
  const shop = shops.find((s) => s.id === link.shopId)!;
  const menu = menus.get(shop.id)!;
  const ownerOnly = () => {
    if (link.role !== 'owner') throw new ApiError(403, 'Only the shop owner can do this');
  };
  const findItem = (itemId: string) => {
    const it = menu.flatMap((c) => c.items).find((i) => i.id === itemId);
    if (!it) throw new ApiError(404, 'Item not found');
    return it;
  };
  const findOrder = (orderId: string) => {
    const o = orders.find((x) => x.id === orderId && x.shopId === shop.id);
    if (!o) throw new ApiError(404, 'Order not found');
    return o;
  };
  let m: RegExpMatchArray | null;

  if (r === 'POST /auth/logout') {
    sessions.delete(token!);
    return { loggedOut: true };
  }
  if (r === 'POST /demo/new-order') {
    if (!shop.isOpen) throw new ApiError(409, `${shop.name} is closed right now`);
    return view(makeOrder(shop.id, Date.now()));
  }
  if (r === 'GET /partner/me') return clone(shopView(shop, link.role));

  if (r === 'PATCH /partner/shop/status') {
    const input = check(shopStatusSchema, body);
    if (input.isOpen !== undefined) shop.isOpen = input.isOpen;
    if (input.maxOpenOrders !== undefined) shop.maxOpenOrders = input.maxOpenOrders;
    if (input.busyExtraMin !== undefined) {
      shop.busyExtraMin = input.busyExtraMin;
      shop.busyUntil = input.busyExtraMin === 0 ? null : Date.now() + input.busyForMin! * MIN;
    }
    return clone(shopView(shop, link.role));
  }

  if (r === 'PATCH /partner/shop/profile') {
    ownerOnly();
    Object.assign(shop, check(shopProfileSchema, body));
    return clone(shopView(shop, link.role));
  }
  if (r === 'POST /partner/problems') {
    check(problemReportSchema, body);
    return { ok: true };
  }
  if (r === 'POST /partner/categories/order') {
    ownerOnly();
    const { ids } = check(categoryOrderSchema, body);
    ids.forEach((cid, i) => {
      const c = menu.find((x) => x.id === cid);
      if (c) c.sort = i;
    });
    menu.sort((a, b) => a.sort - b.sort);
    return { ok: true };
  }
  if ((m = r.match(/^PUT \/partner\/items\/([\w-]+)\/options$/))) {
    ownerOnly();
    const it = findItem(m[1]!);
    it.optionGroups = check(itemOptionsSchema, body).groups.map((g) => ({
      id: id(), name: g.name, minSelect: g.minSelect, maxSelect: g.maxSelect,
      choices: g.choices.map((c) => ({ id: id(), name: c.name, pricePaise: c.pricePaise })),
    }));
    return clone(it);
  }

  if (r === 'GET /partner/menu') {
    return clone(menu.map((c) => ({ ...c, items: [...c.items].sort((a, b) => a.sort - b.sort) })));
  }
  if (r === 'POST /partner/categories') {
    ownerOnly();
    const { name } = check(categoryCreateSchema, body);
    const cat: MenuCategory = { id: id(), name, sort: menu.length, active: true, items: [] };
    menu.push(cat);
    return clone(cat);
  }
  if ((m = r.match(/^PATCH \/partner\/categories\/([\w-]+)$/))) {
    ownerOnly();
    const cat = menu.find((c) => c.id === m![1]);
    if (!cat) throw new ApiError(404, 'Category not found');
    Object.assign(cat, check(categoryUpdateSchema, body));
    return clone(cat);
  }
  if (r === 'POST /partner/items') {
    ownerOnly();
    const input = check(itemCreateSchema, body);
    const cat = menu.find((c) => c.id === input.categoryId);
    if (!cat) throw new ApiError(404, 'Category not found');
    const it: MenuItem = {
      id: id(), name: input.name, description: input.description ?? null, pricePaise: input.pricePaise,
      isVeg: input.isVeg, inStock: input.inStock, sort: cat.items.length, optionGroups: [],
    };
    cat.items.push(it);
    return clone(it);
  }
  if (r === 'POST /partner/items/all-in-stock') {
    let updated = 0;
    for (const it of menu.flatMap((c) => c.items)) if (!it.inStock) (it.inStock = true), updated++;
    return { updated };
  }
  if ((m = r.match(/^PATCH \/partner\/items\/([\w-]+)\/stock$/))) {
    const it = findItem(m[1]!);
    it.inStock = check(stockSchema, body).inStock;
    return clone(it);
  }
  if ((m = r.match(/^PATCH \/partner\/items\/([\w-]+)$/))) {
    ownerOnly();
    const it = findItem(m[1]!);
    const { categoryId, ...changes } = check(itemUpdateSchema, body);
    Object.assign(it, changes);
    const to = categoryId && menu.find((c) => c.id === categoryId);
    if (to && !to.items.includes(it)) {
      for (const c of menu) c.items = c.items.filter((i) => i !== it);
      to.items.push(it);
    }
    return clone(it);
  }
  if ((m = r.match(/^DELETE \/partner\/items\/([\w-]+)$/))) {
    ownerOnly();
    findItem(m[1]!);
    for (const c of menu) c.items = c.items.filter((i) => i.id !== m![1]);
    return { removed: true };
  }

  // Doc 02 P-MONEY: earnings from the demo's own orders that left the shop (no real money here).
  if (r === 'GET /partner/earnings') {
    ownerOnly();
    const { period } = check(earningsQuerySchema, Object.fromEntries(new URLSearchParams(query)));
    const from = { today: startOfIndiaDay, week: startOfIndiaWeek, month: startOfIndiaMonth }[period](new Date());
    const lines: EarningsOrder[] = orders
      .filter((o) => o.shopId === shop.id && o.pickedAt && new Date(o.pickedAt) >= from)
      .map((o) => {
        const { commission, gst } = commissionOn(o.itemsPaise, COMMISSION_DEFAULT_BP);
        return {
          id: o.id,
          orderNo: o.orderNo,
          deliveredAt: o.pickedAt!,
          foodPaise: o.itemsPaise,
          packagingPaise: o.packagingPaise,
          commissionPercent: COMMISSION_DEFAULT_BP / 100,
          commissionPaise: commission,
          gstOnCommissionPaise: gst,
          refundPaise: 0,
          deliveryPayPaise: 0,
          shopSharePaise: o.itemsPaise + o.packagingPaise - commission - gst,
        };
      });
    const sum = (k: keyof EarningsOrder) => lines.reduce((t, l) => t + (l[k] as number), 0);
    const big = commissionOn(sum('foodPaise'), BIG_APP_COMMISSION_BP);
    const out: ShopEarnings = {
      period,
      from: from.toISOString(),
      summary: {
        orders: lines.length,
        salesPaise: sum('foodPaise') + sum('packagingPaise'),
        commissionPaise: sum('commissionPaise'),
        gstOnCommissionPaise: sum('gstOnCommissionPaise'),
        deliveryPayPaise: 0,
        refundsPaise: 0,
        cancelFeesPaise: 0,
        netPaise: sum('shopSharePaise'),
      },
      savings: { momuPaise: sum('commissionPaise') + sum('gstOnCommissionPaise'), bigAppPaise: big.commission + big.gst, bigAppPercent: BIG_APP_COMMISSION_BP / 100 },
      owedPaise: sum('shopSharePaise'),
      payouts: [],
      orders: lines,
    };
    return out;
  }

  if (r === 'GET /partner/orders') {
    const active = !query.includes('view=history');
    // A new student order arrives about once a minute while the shop is open.
    const waiting = orders.filter((o) => o.shopId === shop.id && o.status === 'placed').length;
    if (active && shop.isOpen && waiting < 2 && Date.now() - lastAutoOrder > MIN) {
      lastAutoOrder = Date.now();
      makeOrder(shop.id, Date.now());
    }
    const params = new URLSearchParams(query);
    const q = params.get('q')?.toUpperCase();
    const from = params.get('from');
    const to = params.get('to');
    const day = (o: Order) => new Date(new Date(o.placedAt).getTime() + 330 * MIN).toISOString().slice(0, 10);
    const onBoard = (o: Order) =>
      SHOP_ACTIVE_STATUSES.includes(o.status) || (o.status === 'picked_up' && !!o.pickedAt && Date.now() - new Date(o.pickedAt).getTime() < 60 * MIN);
    const list = orders
      .filter((o) => o.shopId === shop.id && onBoard(o) === active)
      .filter((o) => active || ((!q || o.orderNo.includes(q)) && (!from || day(o) >= from) && (!to || day(o) <= to)))
      .sort((a, b) => (active ? 1 : -1) * (new Date(a.placedAt).getTime() - new Date(b.placedAt).getTime()));
    return clone(list.map(view));
  }
  if ((m = r.match(/^GET \/partner\/orders\/([\w-]+)$/))) return clone(view(findOrder(m[1]!)));
  if ((m = r.match(/^POST \/partner\/orders\/([\w-]+)\/accept$/))) {
    const o = findOrder(m[1]!);
    const { prepMin } = check(acceptOrderSchema, body);
    move(o, 'accepted', { prepMin, acceptedAt: iso(Date.now()), acceptedBy: link.role === 'owner' ? 'Ramesh' : 'Suresh' });
    return clone(view(o));
  }
  if ((m = r.match(/^POST \/partner\/orders\/([\w-]+)\/reject$/))) {
    const o = findOrder(m[1]!);
    const input = check(rejectOrderSchema, body);
    const text: Record<string, string> = {
      item_not_available: 'Item not available', shop_closing: 'Shop closing', too_busy: 'Too busy right now', other: 'Other reason',
    };
    const reason = input.note ? `${text[input.reason]}: ${input.note}` : text[input.reason]!;
    move(o, 'rejected', { cancelledBy: 'shop', cancelReason: reason, closedAt: iso(Date.now()) });
    return clone(view(o));
  }
  if ((m = r.match(/^POST \/partner\/orders\/([\w-]+)\/ready$/))) {
    const o = findOrder(m[1]!);
    if (o.changeAskedAt) throw new ApiError(409, 'Wait for the student to answer the item change first');
    const photo = (body as { packingPhoto?: { mime: string; base64: string } } | undefined)?.packingPhoto;
    if (!photo?.base64) throw new ApiError(400, 'Take a photo of the sealed packet first');
    move(o, 'ready', { readyAt: iso(Date.now()), hasPackingPhoto: true, demoPackingPhotoUrl: `data:${photo.mime};base64,${photo.base64}` });
    return clone(view(o));
  }
  if ((m = r.match(/^POST \/partner\/orders\/([\w-]+)\/more-time$/))) {
    const o = findOrder(m[1]!);
    if (o.status !== 'accepted') throw new ApiError(409, 'Only while you are preparing the order');
    if (o.extraPrepMin > 0) throw new ApiError(409, 'You already added time to this order');
    o.extraPrepMin = 10;
    return clone(view(o));
  }
  if ((m = r.match(/^POST \/partner\/orders\/([\w-]+)\/remove-items$/))) {
    const o = findOrder(m[1]!);
    const { itemIds } = check(removeItemsSchema, body);
    const left = o.items.filter((i) => !i.removedAt);
    if (o.status !== 'accepted') throw new ApiError(409, 'Items can be removed only while you are preparing the order');
    if (itemIds.length >= left.length) throw new ApiError(409, 'You can’t remove every item. Reject the order instead');
    for (const i of o.items) if (itemIds.includes(i.id)) i.removeAsked = true;
    o.changeAskedAt = iso(Date.now());
    return clone(view(o));
  }
  if ((m = r.match(/^POST \/partner\/orders\/([\w-]+)\/picked-up$/))) {
    const o = findOrder(m[1]!);
    if (!o.rider) throw new ApiError(409, 'No rider has this order yet');
    move(o, 'picked_up', { pickedAt: iso(Date.now()) });
    return clone(view(o));
  }

  throw new ApiError(404, `Not in the demo: ${method} ${route}`);
}
