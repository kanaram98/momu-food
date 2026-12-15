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
  /** Cash order cancelled after the shop accepted: fee added to the student's dues (S-ORD-04, ₹30). */
  cancelFeeAfterAccept: 3_000 as Paise,
  /** Minutes the student has to answer when the shop removes an out-of-stock item (S-ORD-05). */
  itemChangeAnswerMin: 3,
  /** "Need more time": minutes the shop can add, once per order (P-ORD-07). */
  moreTimeMin: 10,
} as const;

/** Why a student cancels after the shop has accepted (doc 01 S-ORD-04). */
export const STUDENT_CANCEL_REASONS = {
  changed_mind: 'Changed my mind',
  ordered_by_mistake: 'Ordered by mistake',
  taking_too_long: 'Taking too long',
  other: 'Other reason',
} as const;
export type StudentCancelReason = keyof typeof STUDENT_CANCEL_REASONS;

/**
 * Momu's support phone for the Help screens. Empty until the owner decides the number
 * [Open: question 15]; the apps hide the call and WhatsApp buttons while it is empty.
 */
export const SUPPORT_PHONE: string | null = null;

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
