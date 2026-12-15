import { travelMinutes } from './delivery-time';
import { roadMeters, type LatLng } from './geo';

/**
 * The rider on the student's and the shop's map. The rider app sends its place every 7
 * seconds during an order (doc 03 R-LOC-01). A place older than this is not shown: the
 * phone may be off or out of network, and an old dot would mislead.
 */
export const RIDER_SPOT_MAX_AGE_SEC = 5 * 60;

export interface RiderLastPlace {
  lastLat: number | null;
  lastLng: number | null;
  lastSeenAt: Date | null;
}

export interface RiderSpot extends LatLng {
  /** When the rider's phone sent this place. */
  at: Date;
}

/** Where the rider is now, or null when the last place is missing or too old. */
export function riderSpot(r: RiderLastPlace, now: Date = new Date()): RiderSpot | null {
  if (r.lastLat == null || r.lastLng == null || !r.lastSeenAt) return null;
  if (now.getTime() - r.lastSeenAt.getTime() > RIDER_SPOT_MAX_AGE_SEC * 1000) return null;
  return { lat: r.lastLat, lng: r.lastLng, at: r.lastSeenAt };
}

/** Minutes for the rider to reach a place (road distance at the usual speed), at least 1. */
export const minutesAway = (from: LatLng, to: LatLng): number =>
  Math.max(1, travelMinutes(roadMeters(from, to)));
