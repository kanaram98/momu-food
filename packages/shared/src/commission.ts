import { gstOn, type Paise } from './money';

/**
 * Momu's commission on a shop's orders (owner decided 2026-12-16: a % per order, 10% by
 * default, set per shop by the admin, plus 18% GST on the commission). Rates are kept in
 * basis points (1000 = 10%) so a shop can have e.g. 12.5%.
 *
 * Commission is worked out on the food only; packaging goes to the shop in full.
 */
export const DEFAULT_COMMISSION_BP = 1000;
export const MAX_COMMISSION_BP = 3000;
export const COMMISSION_GST_PERCENT = 18;

/**
 * For the "you saved" line: about what other delivery apps take from a shop (25% + GST),
 * clearly shown as an estimate (doc 02 P-MONEY-04 [Proposal]; the admin may change it later).
 */
export const OTHER_APPS_ESTIMATE_BP = 2500;

export interface ShopShare {
  commissionPaise: Paise;
  commissionGstPaise: Paise;
  /** What the shop gets: food + packaging − commission − GST on commission. */
  sharePaise: Paise;
}

export function shopShare(
  foodPaise: Paise,
  packagingPaise: Paise,
  commissionBp: number,
): ShopShare {
  const commissionPaise = Math.round((foodPaise * commissionBp) / 10_000);
  const commissionGstPaise = gstOn(commissionPaise, COMMISSION_GST_PERCENT);
  return {
    commissionPaise,
    commissionGstPaise,
    sharePaise: foodPaise + packagingPaise - commissionPaise - commissionGstPaise,
  };
}

/** About what the same food would cost the shop on other apps: commission + GST on it. */
export const otherAppsCost = (foodPaise: Paise): Paise => {
  const c = Math.round((foodPaise * OTHER_APPS_ESTIMATE_BP) / 10_000);
  return c + gstOn(c, COMMISSION_GST_PERCENT);
};

/** 1000 -> "10%", 1250 -> "12.5%". */
export const percentText = (bp: number): string => `${bp / 100}%`;
