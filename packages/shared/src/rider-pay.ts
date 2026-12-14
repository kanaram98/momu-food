import type { Paise } from './money';

/**
 * Rider pay per order (doc 03 section 7, [Proposal]: the owner decides the final numbers;
 * later they come from admin Settings as versioned rules).
 *   Up to 3 km                 ₹25
 *   Each extra km (rounded up) +₹5   (Achrol to NIMS, 8 km = ₹50)
 *   Second order on the trip   ₹20 for that order instead of the distance pay [Proposal]
 *   Rain or late night         +₹10 (once, even if both)
 */
export interface RiderPaySettings {
  base: Paise;
  baseKm: number;
  perExtraKm: Paise;
  secondOrder: Paise;
  rainOrNight: Paise;
  /** Late night in India time: from nightFromHour (23 = 11 pm) until nightUntilHour (5 = 5 am). */
  nightFromHour: number;
  nightUntilHour: number;
}

export const DRAFT_RIDER_PAY: RiderPaySettings = {
  base: 2500,
  baseKm: 3,
  perExtraKm: 500,
  secondOrder: 2000,
  rainOrNight: 1000,
  nightFromHour: 23,
  nightUntilHour: 5,
};

export interface RiderPayInput {
  /** Shop to drop, road distance in metres. */
  tripMeters: number;
  /** This order is the second one on a trip the rider is already doing. */
  secondOrder?: boolean;
  /** Admin's rain switch is on. */
  rain?: boolean;
  /** When the offer is made; used for the late-night bonus. */
  at?: Date;
}

export interface RiderPay {
  base: Paise;
  extraKm: number;
  extraKmPay: Paise;
  bonus: Paise;
  total: Paise;
}

/** Hour of the day in India (UTC+5:30), 0-23. */
export function indiaHour(at: Date): number {
  const minutes = at.getUTCHours() * 60 + at.getUTCMinutes() + 330;
  return Math.floor((minutes % 1440) / 60);
}

export function isLateNight(at: Date, s: RiderPaySettings = DRAFT_RIDER_PAY): boolean {
  const h = indiaHour(at);
  return h >= s.nightFromHour || h < s.nightUntilHour;
}

export function riderPay(input: RiderPayInput, s: RiderPaySettings = DRAFT_RIDER_PAY): RiderPay {
  const bonus = input.rain || (input.at && isLateNight(input.at, s)) ? s.rainOrNight : 0;
  if (input.secondOrder) {
    return { base: s.secondOrder, extraKm: 0, extraKmPay: 0, bonus, total: s.secondOrder + bonus };
  }
  const km = Math.max(0, input.tripMeters) / 1000;
  // Tiny rounding guard: 3.0000001 km must not count as an extra km.
  const extraKm = Math.max(0, Math.ceil(Math.round((km - s.baseKm) * 1000) / 1000));
  const extraKmPay = extraKm * s.perExtraKm;
  return { base: s.base, extraKm, extraKmPay, bonus, total: s.base + extraKmPay + bonus };
}
