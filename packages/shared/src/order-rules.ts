import { formatRupees, type Paise } from './money';

/**
 * Order limits and cash-on-delivery rules (doc 01 S-CART-02, S-PAY-01, S-PAY-04).
 * All numbers are [Proposal]: the owner decides; later they come from admin Settings.
 */
export const ORDER_RULES = {
  /** Most an order can be worth (₹5,000). */
  maxOrderValue: 500_000 as Paise,
  /** Orders a student can have on the way at once. */
  maxActiveOrders: 3,
  /** Cash on delivery for a student with no delivered order yet: up to ₹300. */
  codNewStudentLimit: 30_000 as Paise,
  /** Delivered orders after which cash on delivery has no limit. */
  codFullAfterDelivered: 1,
} as const;

export type CodCheck = { allowed: true } | { allowed: false; reason: string };

/**
 * Can this student pay cash on delivery for this total?
 * (Refusals and a low trust score will also turn it off once those records exist.)
 */
export function codAllowed(deliveredOrders: number, total: Paise, rules = ORDER_RULES): CodCheck {
  if (deliveredOrders >= rules.codFullAfterDelivered || total <= rules.codNewStudentLimit) return { allowed: true };
  const limit = formatRupees(rules.codNewStudentLimit);
  return {
    allowed: false,
    reason: `Cash on delivery is up to ${limit} until your first order is delivered. Remove some items to continue.`,
  };
}
