/** Order life cycle, from doc 05 section 3 (order_status) and section 5 (allowed changes). */
export const ORDER_STATUSES = [
  'placed',
  'accepted',
  'ready',
  'picked_up',
  'delivered',
  'undelivered',
  'rejected',
  'cancelled',
  'expired',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Final states: nothing changes after these. */
export const FINAL_STATUSES: readonly OrderStatus[] = [
  'delivered',
  'undelivered',
  'rejected',
  'cancelled',
  'expired',
];

export const isFinished = (s: OrderStatus): boolean => FINAL_STATUSES.includes(s);

/** Orders the shop still has to work on (the "active" list in the shop app). */
export const SHOP_ACTIVE_STATUSES: readonly OrderStatus[] = ['placed', 'accepted', 'ready'];

export type OrderActor = 'student' | 'shop' | 'rider' | 'admin' | 'system';

/**
 * Allowed status changes and who may make them (doc 05 section 5).
 * Extra conditions (packing photo, delivery code, GPS) are checked where the change happens.
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, Partial<Record<OrderStatus, OrderActor[]>>> = {
  placed: {
    accepted: ['shop'],
    rejected: ['shop'],
    cancelled: ['student', 'admin'],
    expired: ['system'],
  },
  // system: the student didn't answer the shop's item change in time (doc 01 S-ORD-05).
  accepted: { ready: ['shop'], cancelled: ['student', 'admin', 'system'] },
  ready: { picked_up: ['rider', 'shop'], cancelled: ['student', 'admin'] },
  picked_up: { delivered: ['rider', 'shop'], undelivered: ['rider'] },
  delivered: {},
  undelivered: {},
  rejected: {},
  cancelled: {},
  expired: {},
};

export function canMoveOrder(from: OrderStatus, to: OrderStatus, actor: OrderActor): boolean {
  return ORDER_TRANSITIONS[from][to]?.includes(actor) ?? false;
}
