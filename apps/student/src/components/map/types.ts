import type { LatLng } from '@momu/shared';
import type { Zone } from '../../types';

/** Where the map should go, e.g. after "Use current location". A new object = move again. */
export interface MapTarget extends LatLng {
  zoom?: number;
  /** GPS accuracy in metres: drawn as a circle around the point. */
  accuracyM?: number;
}

/** What both maps (Google and OpenStreetMap) take, so the address form works with either. */
export interface PinMapProps {
  /** Where the map opens. */
  start: MapTarget;
  target?: MapTarget | null;
  /** Drawn lightly so the student can see where Momu delivers. */
  zones: Zone[];
  /** The pin can't move (an order on the way uses this address). */
  locked?: boolean;
  /** The point under the pin, every time the map moves. */
  onMove: (p: LatLng) => void;
  /** The student moved the map by hand or picked a searched place (an old GPS accuracy no longer applies). */
  onUserDrag?: () => void;
}

/** 6 decimals = about 10 cm: plenty, and keeps the numbers short. */
export const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

export const ZONE_COLOR = '#1e6b45';

/**
 * How far from the centre of Momu's area "Search a place" looks: 25 km. Wider than the
 * delivery zone (10 km) on purpose, so a student searching a place just outside it sees
 * "Outside delivery area" instead of finding nothing. The delivery zone itself is unchanged.
 */
export const PLACE_SEARCH_RADIUS_M = 25_000;
