/** Order life cycle as shown in the prototypes. Names are draft until doc 05 is final. */
export const ORDER_STATUSES = [
  'placed',
  'accepted',
  'preparing',
  'ready',
  'picked_up',
  'delivered',
  'rejected',
  'cancelled',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const isFinished = (s: OrderStatus): boolean =>
  s === 'delivered' || s === 'rejected' || s === 'cancelled';
