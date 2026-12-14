/**
 * Map points and distances.
 * We keep plain latitude/longitude numbers for now (owner's choice, 13 Dec 2026): with
 * about 50 shops and 20 riders simple maths is enough. A map database (PostGIS, doc 05)
 * can come later at full scale.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_M = 6_371_008.8;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Straight-line ("as the crow flies") distance in metres between two points. */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h)));
}

/**
 * Roads are longer than a straight line. Until we use a maps service, the road distance
 * is estimated as straight line x 1.3 [Proposal]; the owner can change this number.
 */
export const ROAD_FACTOR = 1.3;

/** Estimated road distance in metres. */
export function roadMeters(a: LatLng, b: LatLng, factor: number = ROAD_FACTOR): number {
  return Math.round(distanceMeters(a, b) * factor);
}

/**
 * Momu delivers within about 10 km of a shop (doc 00: the 10 km area around Achrol), measured
 * in a straight line. Used both for the shop list and when an order is placed.
 */
export const MAX_DELIVERY_METERS = 10_000;

/** A service area: a centre point and a radius in metres (doc 05 "zones"). */
export interface ZoneArea {
  center: LatLng;
  radiusM: number;
}

/** True if the point is inside at least one of the zones (on the edge counts as inside). */
export function insideAnyZone(point: LatLng, zones: ZoneArea[]): boolean {
  return zones.some((z) => distanceMeters(z.center, point) <= z.radiusM);
}

/** 3900 -> "3.9 km", 650 -> "650 m". */
export function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters / 10) * 10} m` : `${(meters / 1000).toFixed(1)} km`;
}
