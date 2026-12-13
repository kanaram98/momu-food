/**
 * Fake API for the shareable demo build only (vite build --mode demo).
 * Same routes and rules as apps/api/src/partner, but the data lives in this browser tab:
 * nothing is saved and every visitor gets their own copy. All names and numbers are samples.
 */
import {
  acceptOrderSchema,
  canMoveOrder,
  categoryCreateSchema,
  categoryUpdateSchema,
  itemCreateSchema,
  itemUpdateSchema,
  otpRequestSchema,
  otpVerifySchema,
  rejectOrderSchema,
  shopStatusSchema,
  stockSchema,
  SHOP_ACTIVE_STATUSES,
  type OrderStatus,
} from '@momu/shared';
import type { ZodType } from 'zod';
import { ApiError, type ApiOptions } from '../api';
import type { MenuCategory, MenuItem, ShopMe, ShopOrder } from '../types';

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

function addShop(name: string, addressText: string, menu: Record<string, [string, number, boolean?, boolean?][]>) {
  const shop: Shop = {
    id: id(), name, phone: '+919000000100', addressText, status: 'active', isOpen: true,
    packagingPaise: rs(15), avgPrepMin: 20, maxOpenOrders: null, busyUntil: null, busyExtraMin: 0,
  };
  shops.push(shop);
  menus.set(
    shop.id,
    Object.entries(menu).map(([cat, items], i) => ({
      id: id(), name: cat, sort: i, active: true,
      items: items.map(([n, price, isVeg = true, inStock = true], j) => ({
        id: id(), name: n, description: null, pricePaise: rs(price), isVeg, inStock, sort: j,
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
users.set('+919000000021', { shopId: chai.id, role: 'owner' });

const STUDENTS = ['Rohit', 'Priya', 'Aman', 'Sneha', 'Karan', 'Neha', 'Vikas', 'Anjali'];
const NOTES = [null, null, 'Less spicy please', 'No onion in one roll', 'Extra chutney'];
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;

function makeOrder(shopId: string, placedAt: number, status: OrderStatus = 'placed'): Order {
  const inStock = menus.get(shopId)!.flatMap((c) => c.items).filter((i) => i.inStock);
  const chosen = [...inStock].sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 3));
  const items = chosen.map((i) => {
    const qty = Math.random() < 0.3 ? 2 : 1;
    return { name: i.name, isVeg: i.isVeg, unitPaise: i.pricePaise, qty, linePaise: i.pricePaise * qty };
  });
  const shop = shops.find((s) => s.id === shopId)!;
  const o: Order = {
    id: id(), shopId, orderNo: `MF-DEMO-${String(++orderNo).padStart(3, '0')}`, status, paymentMethod: Math.random() < 0.5 ? 'cod' : 'online',
    studentNote: pick(NOTES), prepMin: null, itemsPaise: items.reduce((s, i) => s + i.linePaise, 0),
    packagingPaise: shop.packagingPaise, placedAt: iso(placedAt), acceptedAt: null, readyAt: null, closedAt: null,
    cancelledBy: null, cancelReason: null, studentFirstName: pick(STUDENTS), answerBy: null, readyBy: null, items,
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
  Object.assign(cooking, { prepMin: 15, acceptedAt: iso(now - 6 * MIN) });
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
  for (const s of shops) if (s.busyUntil && s.busyUntil < now) Object.assign(s, { busyUntil: null, busyExtraMin: 0 });
}

function view(o: Order): ShopOrder {
  const { shopId: _shop, ...rest } = o;
  return {
    ...rest,
    answerBy: o.status === 'placed' ? iso(new Date(o.placedAt).getTime() + 3 * MIN) : null,
    readyBy: o.acceptedAt && o.prepMin ? iso(new Date(o.acceptedAt).getTime() + o.prepMin * MIN) : null,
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
      isVeg: input.isVeg, inStock: input.inStock, sort: cat.items.length,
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
    Object.assign(it, check(itemUpdateSchema, body));
    return clone(it);
  }
  if ((m = r.match(/^DELETE \/partner\/items\/([\w-]+)$/))) {
    ownerOnly();
    findItem(m[1]!);
    for (const c of menu) c.items = c.items.filter((i) => i.id !== m![1]);
    return { removed: true };
  }

  if (r === 'GET /partner/orders') {
    const active = !query.includes('view=history');
    // A new student order arrives about once a minute while the shop is open.
    const waiting = orders.filter((o) => o.shopId === shop.id && o.status === 'placed').length;
    if (active && shop.isOpen && waiting < 2 && Date.now() - lastAutoOrder > MIN) {
      lastAutoOrder = Date.now();
      makeOrder(shop.id, Date.now());
    }
    const list = orders
      .filter((o) => o.shopId === shop.id && SHOP_ACTIVE_STATUSES.includes(o.status) === active)
      .sort((a, b) => (active ? 1 : -1) * (new Date(a.placedAt).getTime() - new Date(b.placedAt).getTime()));
    return clone(list.map(view));
  }
  if ((m = r.match(/^GET \/partner\/orders\/([\w-]+)$/))) return clone(view(findOrder(m[1]!)));
  if ((m = r.match(/^POST \/partner\/orders\/([\w-]+)\/accept$/))) {
    const o = findOrder(m[1]!);
    const { prepMin } = check(acceptOrderSchema, body);
    move(o, 'accepted', { prepMin, acceptedAt: iso(Date.now()) });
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
    move(o, 'ready', { readyAt: iso(Date.now()) });
    return clone(view(o));
  }

  throw new ApiError(404, `Not in the demo: ${method} ${route}`);
}
