import { gstOn, type Paise } from './money';

/*
 * How one delivered order's money is shared out (doc 05 section 6). The API writes these
 * amounts into the ledger; the shop app shows them as the order-by-order breakdown (P-MONEY-02).
 */

/** Momu's commission on food, in basis points: 1000 = 10% [Proposal]. Each shop can have its own. */
export const COMMISSION_DEFAULT_BP = 1000;
/** GST on Momu's commission (a service): 18%, set by law. */
export const COMMISSION_GST_PERCENT = 18;

/**
 * Commission on a typical big delivery app, for the shop's savings estimate (doc 02 P-MONEY-04):
 * 25% of food plus GST [Proposal]. Clearly shown as an estimate.
 */
export const BIG_APP_COMMISSION_BP = 2500;

/** Commission and the GST on it, for a food total (packaging is not charged commission). */
export function commissionOn(itemsPaise: Paise, bp: number): { commission: Paise; gst: Paise } {
  const commission = Math.round((itemsPaise * bp) / 10_000);
  return { commission, gst: gstOn(commission, COMMISSION_GST_PERCENT) };
}

export interface SettlementInput {
  items: Paise;
  packaging: Paise;
  gstFood: Paise;
  deliveryFee: Paise;
  deliveryGst: Paise;
  platformFee: Paise;
  platformGst: Paise;
  /** What the student paid for this order: the bill, plus old dues, minus Momu credit used. */
  grandTotal: Paise;
  dues: Paise;
  creditUsed: Paise;
  riderPay: Paise;
  commissionBp: number;
}

/** Everyone's part of one order. All amounts are ≥ 0, except `momu`, which can be below zero. */
export interface Settlement {
  /** Money that came in: cash the rider collected, or the online payment. */
  received: Paise;
  /** Momu credit the student spent (Momu owed it to them; now it pays for food). */
  creditUsed: Paise;
  /** Old fees the student paid with this order. */
  duesPaid: Paise;
  commission: Paise;
  gstOnCommission: Paise;
  /** Owed to the shop: food + packaging − commission − GST on commission. */
  shop: Paise;
  /** Owed to the government: GST on food, fees and commission. */
  gst: Paise;
  /** Owed to the rider. */
  rider: Paise;
  /** Momu keeps: commission + delivery fee + platform fee − rider pay. */
  momu: Paise;
}

export function settleOrder(o: SettlementInput): Settlement {
  const { commission, gst: gstOnCommission } = commissionOn(o.items, o.commissionBp);
  const s: Settlement = {
    received: o.grandTotal,
    creditUsed: o.creditUsed,
    duesPaid: o.dues,
    commission,
    gstOnCommission,
    shop: o.items + o.packaging - commission - gstOnCommission,
    gst: o.gstFood + o.deliveryGst + o.platformGst + gstOnCommission,
    rider: o.riderPay,
    momu: commission + o.deliveryFee + o.platformFee - o.riderPay,
  };
  // Money in must equal money out, to the paisa (the ledger refuses anything else).
  const off = s.received + s.creditUsed - s.duesPaid - s.shop - s.gst - s.rider - s.momu;
  if (off !== 0) throw new Error(`Order money doesn't add up: off by ${off} paise`);
  return s;
}

/** Periods on the shop's Earnings screen (doc 02 P-MONEY-01). */
export const EARNINGS_PERIODS = ['today', 'week', 'month'] as const;
export type EarningsPeriod = (typeof EARNINGS_PERIODS)[number];
