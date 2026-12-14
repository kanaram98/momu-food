/**
 * Delivery time shown to students (doc 01 S-BRW-06):
 *   shop's cooking time + rider travel time + Busy extra minutes, shown as a 10-minute range.
 *
 * Rider travel time needs an average speed on these roads. 20 km/h (3 minutes per km) is a
 * [Proposal]: the owner decides; later it comes from admin Settings.
 */
export const RIDER_SPEED_KMH = 20;

export interface DeliveryEstimateInput {
  /** The shop's usual cooking time in minutes. */
  prepMin: number;
  /** Estimated road distance from the shop to the student's pin, in metres. */
  roadMeters: number;
  /** Extra minutes while the shop is in Busy mode (0 when not busy). */
  busyExtraMin?: number;
}

export interface DeliveryEstimate {
  /** e.g. 30 */
  minMin: number;
  /** e.g. 40 */
  maxMin: number;
}

/** Minutes for the rider to ride the distance, rounded up. */
export function travelMinutes(roadMeters: number, speedKmh: number = RIDER_SPEED_KMH): number {
  return Math.ceil((roadMeters / 1000 / speedKmh) * 60);
}

/** A 10-minute range starting at the total rounded to the nearest 5 minutes (at least 10). */
export function estimateDelivery(input: DeliveryEstimateInput, speedKmh: number = RIDER_SPEED_KMH): DeliveryEstimate {
  const total = input.prepMin + travelMinutes(input.roadMeters, speedKmh) + (input.busyExtraMin ?? 0);
  const minMin = Math.max(10, Math.round(total / 5) * 5);
  return { minMin, maxMin: minMin + 10 };
}

/** { minMin: 30, maxMin: 40 } -> "30–40 min". */
export const formatEstimate = (e: DeliveryEstimate): string => `${e.minMin}–${e.maxMin} min`;
