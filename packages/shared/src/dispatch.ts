import { distanceMeters, roadMeters, type LatLng } from './geo';
import { RIDER_RULES } from './rider-rules';

/**
 * Choosing which rider is offered an order (doc 03 section 6). Pure functions, so the
 * rules can be tested without a database; the API feeds them the live riders.
 */

/** A named part of the area, e.g. "Amity side" (used for "Heading to"). */
export interface DispatchArea {
  id: string;
  name: string;
  center: LatLng;
  radiusM: number;
}

export interface DispatchOrder {
  pickup: LatLng;
  drop: LatLng;
  /** Cash on delivery: riders at their cash limit don't get these. */
  cod: boolean;
}

export interface DispatchRider {
  id: string;
  at: LatLng;
  headingAreaId: string | null;
  cashHeldPaise: number;
  cashLimitPaise: number;
}

export interface RankedRider {
  riderId: string;
  /** Estimated road distance from the rider to the shop. */
  riderMeters: number;
  /** The drop point is in the area the rider said they are heading to. */
  routeMatch: boolean;
  /** Higher is better; kept with each offer so the choice can be checked later. */
  score: number;
}

/** The area a point lies in (the nearest centre if areas overlap), or null. */
export function areaOf<A extends DispatchArea>(point: LatLng, areas: readonly A[]): A | null {
  let best: A | null = null;
  let bestM = Infinity;
  for (const a of areas) {
    const m = distanceMeters(point, a.center);
    if (m <= a.radiusM && m < bestM) {
      best = a;
      bestM = m;
    }
  }
  return best;
}

/** Doc 03 R-CASH-01: a rider at the cash limit gets only online-paid orders. */
export const canTakeCash = (r: Pick<DispatchRider, 'cashHeldPaise' | 'cashLimitPaise'>) =>
  r.cashHeldPaise < r.cashLimitPaise;

/**
 * Riders in the order they should be offered the order:
 * 1. riders whose "Heading to" area contains the drop point ("On your route"), then
 * 2. the nearest to the shop.
 * Riders farther than the dispatch radius from the shop, and riders at their cash limit
 * for a cash order, are left out.
 */
export function rankRiders(
  order: DispatchOrder,
  riders: readonly DispatchRider[],
  areas: readonly DispatchArea[],
  radiusM: number = RIDER_RULES.dispatchRadiusM,
): RankedRider[] {
  const dropArea = areaOf(order.drop, areas);
  return riders
    .flatMap((r) => {
      const straight = distanceMeters(r.at, order.pickup);
      if (straight > radiusM) return [];
      if (order.cod && !canTakeCash(r)) return [];
      const routeMatch = !!dropArea && r.headingAreaId === dropArea.id;
      // A route match beats any distance; after that, nearer is better.
      const score = (routeMatch ? 100_000 : 0) + Math.max(0, radiusM - straight);
      return [{ riderId: r.id, riderMeters: roadMeters(r.at, order.pickup), routeMatch, score }];
    })
    .sort((a, b) => b.score - a.score);
}
