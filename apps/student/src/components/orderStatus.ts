import type { OrderStatus } from '@momu/shared';

/** Words the student sees for each order status (doc 01 S-ORD-01). */
export const STATUS_TEXT: Record<OrderStatus, string> = {
  placed: 'Waiting for the shop to accept',
  accepted: 'The shop is preparing your food',
  ready: 'Food is packed, waiting for the rider',
  picked_up: 'The rider is on the way',
  delivered: 'Delivered',
  undelivered: 'Could not be delivered',
  rejected: 'The shop could not take this order',
  cancelled: 'Cancelled',
  expired: 'The shop did not answer in time',
};

/** Colour of the status pill: on its way, done, or stopped. */
export const statusTone = (s: OrderStatus): 'live' | 'done' | 'stopped' =>
  s === 'delivered' ? 'done' : ['undelivered', 'rejected', 'cancelled', 'expired'].includes(s) ? 'stopped' : 'live';

/** "14 Dec, 7:05 pm" */
export const whenText = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
