import { gstOn, type Paise } from './money';

/**
 * Fee and tax settings. Values are the discussion figures from the design docs;
 * the owner decides the final numbers, and in the app they come from admin Settings.
 */
export interface BillSettings {
  foodGstPercent: number; // GST on food and packaging
  deliveryFee: Paise;
  platformFee: Paise;
  serviceGstPercent: number; // GST on delivery and platform fees
}

export const DRAFT_SETTINGS: BillSettings = {
  foodGstPercent: 5,
  deliveryFee: 2000,
  platformFee: 500,
  serviceGstPercent: 18,
};

export interface BillInput {
  items: { price: Paise; qty: number }[];
  packaging: Paise;
}

export interface Bill {
  food: Paise;
  packaging: Paise;
  foodGst: Paise;
  deliveryFee: Paise;
  deliveryGst: Paise;
  platformFee: Paise;
  platformGst: Paise;
  total: Paise;
}

/** What the student pays after old dues and Momu credit (doc 01 S-CART-05). */
export interface Payable {
  /** Unpaid fees (late cancel, refusal) added to this order. */
  dues: Paise;
  /** Momu credit taken off. */
  creditUsed: Paise;
  /** Bill total + dues − credit. */
  total: Paise;
}

/**
 * Adds old dues and takes off Momu credit. Credit is used automatically unless the student
 * switches it off, and never makes the total go below zero.
 */
export function applyDuesAndCredit(billTotal: Paise, dues: Paise, creditBalance: Paise, useCredit = true): Payable {
  const before = billTotal + Math.max(0, dues);
  const creditUsed = useCredit ? Math.min(Math.max(0, creditBalance), before) : 0;
  return { dues: Math.max(0, dues), creditUsed, total: before - creditUsed };
}

export function calculateBill(input: BillInput, s: BillSettings = DRAFT_SETTINGS): Bill {
  const food = input.items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const foodGst = gstOn(food + input.packaging, s.foodGstPercent);
  const deliveryGst = gstOn(s.deliveryFee, s.serviceGstPercent);
  const platformGst = gstOn(s.platformFee, s.serviceGstPercent);
  const total =
    food + input.packaging + foodGst + s.deliveryFee + deliveryGst + s.platformFee + platformGst;
  return {
    food,
    packaging: input.packaging,
    foodGst,
    deliveryFee: s.deliveryFee,
    deliveryGst,
    platformFee: s.platformFee,
    platformGst,
    total,
  };
}
