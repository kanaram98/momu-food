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
