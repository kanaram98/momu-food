import { useSyncExternalStore } from 'react';

/**
 * The cart (doc 01 S-CART-01, 02), kept on the phone for 24 hours. One shop per cart.
 * Prices here are only for the cart bar; the real bill always comes from the server.
 */

const KEY = 'momu.student.cart';
const KEEP_MS = 24 * 60 * 60 * 1000;
export const MAX_QTY = 50; // per line (S-CART-02)
export const MAX_LINES = 30;

export interface CartLine {
  menuItemId: string;
  name: string;
  isVeg: boolean;
  pricePaise: number;
  qty: number;
}

export interface Cart {
  shopId: string;
  shopName: string;
  lines: CartLine[];
  /** Cooking note for the shop (S-CART-04). */
  note: string;
  /** One key per checkout: a double tap or a retry sends the same one (S-PAY-03). New when the cart changes. */
  checkoutKey: string;
  updatedAt: number;
}

const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

// Storage can be blocked (private mode); then the cart lasts until the page closes.
let memory: string | null = null;
function readRaw(): string | null {
  try {
    return localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}
function save(cart: Cart | null) {
  memory = cart ? JSON.stringify(cart) : null;
  try {
    if (cart) localStorage.setItem(KEY, memory!);
    else localStorage.removeItem(KEY);
  } catch {
    /* kept in memory */
  }
  listeners.forEach((l) => l());
}

// React compares snapshots, so the same text must give the same object.
let cache: { raw: string | null; cart: Cart | null } = { raw: null, cart: null };
function current(): Cart | null {
  const raw = readRaw();
  if (raw !== cache.raw) {
    let cart: Cart | null = null;
    try {
      const c = JSON.parse(raw ?? 'null') as Cart | null;
      if (c && Array.isArray(c.lines) && c.lines.length && Date.now() - c.updatedAt < KEEP_MS) cart = c;
    } catch {
      /* broken value: empty cart */
    }
    cache = { raw, cart };
  }
  return cache.cart;
}

const newKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

/** Save a changed cart (an empty one is removed). Item changes get a new checkout key. */
function update(cart: Cart, itemsChanged = true) {
  if (!cart.lines.length) return save(null);
  save({ ...cart, updatedAt: Date.now(), checkoutKey: itemsChanged ? newKey() : cart.checkoutKey });
}

export interface ShopRef {
  id: string;
  name: string;
}
export interface ItemRef {
  id: string;
  name: string;
  isVeg: boolean;
  pricePaise: number;
}

export const cartActions = {
  /** Adds one. Returns false (and changes nothing) when the cart holds another shop's items. */
  add(shop: ShopRef, item: ItemRef): boolean {
    const cart = current();
    if (cart && cart.shopId !== shop.id) return false;
    const base: Cart = cart ?? { shopId: shop.id, shopName: shop.name, lines: [], note: '', checkoutKey: '', updatedAt: 0 };
    const line = base.lines.find((l) => l.menuItemId === item.id);
    if (line && line.qty >= MAX_QTY) return true;
    if (!line && base.lines.length >= MAX_LINES) return true;
    const lines = line
      ? base.lines.map((l) => (l === line ? { ...l, qty: l.qty + 1 } : l))
      : [...base.lines, { menuItemId: item.id, name: item.name, isVeg: item.isVeg, pricePaise: item.pricePaise, qty: 1 }];
    update({ ...base, lines });
    return true;
  },

  /** Empties the cart and starts a new one with this item ("Start new cart"). */
  startNew(shop: ShopRef, item: ItemRef) {
    save(null);
    cartActions.add(shop, item);
  },

  /** Sets a line's quantity; 0 removes it. */
  setQty(menuItemId: string, qty: number) {
    const cart = current();
    if (!cart) return;
    const q = Math.min(MAX_QTY, Math.max(0, qty));
    const lines = cart.lines
      .map((l) => (l.menuItemId === menuItemId ? { ...l, qty: q } : l))
      .filter((l) => l.qty > 0);
    update({ ...cart, lines });
  },

  remove(menuItemId: string) {
    cartActions.setQty(menuItemId, 0);
  },

  setNote(note: string) {
    const cart = current();
    if (cart) update({ ...cart, note: note.slice(0, 200) }, false);
  },

  /** Takes the server's current names and prices (S-CART-02 "changed prices are updated"). */
  refreshPrices(fresh: { menuItemId: string; name: string; unitPaise: number }[]) {
    const cart = current();
    if (!cart) return;
    const lines = cart.lines.map((l) => {
      const f = fresh.find((x) => x.menuItemId === l.menuItemId);
      return f && f.unitPaise > 0 && (f.unitPaise !== l.pricePaise || f.name !== l.name)
        ? { ...l, name: f.name, pricePaise: f.unitPaise }
        : l;
    });
    if (lines.some((l, i) => l !== cart.lines[i])) update({ ...cart, lines }, false);
  },

  clear: () => save(null),
};

export function useCart(): Cart | null {
  return useSyncExternalStore(subscribe, current);
}

/** Items and amount for the cart bar. */
export function cartSummary(cart: Cart | null) {
  if (!cart) return { count: 0, paise: 0 };
  return {
    count: cart.lines.reduce((n, l) => n + l.qty, 0),
    paise: cart.lines.reduce((n, l) => n + l.qty * l.pricePaise, 0),
  };
}

// Another browser tab changed the cart: show it here too.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) listeners.forEach((l) => l());
  });
}
