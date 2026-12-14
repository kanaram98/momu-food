import { insideAnyZone, type LatLng } from '@momu/shared';
import type { Zone } from '../../types';
import { PLACE_SEARCH_RADIUS_M } from './types';

/**
 * "Search a place" for the free map (doc 01 S-ADDR-01), used when no Google Maps key is set.
 * OpenStreetMap's free place search (Nominatim): no account or key, but its rules allow
 * about one search per second and no suggestions while typing, so the student presses
 * Search. Fine for testing; before the pilot the owner picks a maps service (doc 08) and
 * VITE_GEOCODER_URL can point to another Nominatim-style service. Typed text goes to it.
 */
const GEOCODER = import.meta.env.VITE_GEOCODER_URL ?? 'https://nominatim.openstreetmap.org/search';
const MIN_GAP_MS = 1100; // the free service allows about one search per second

export interface FoundPlace extends LatLng {
  /** e.g. "Amity University" */
  name: string;
  /** The rest of the address, e.g. "NH248, Chandwaji, Jaipur" */
  detail: string;
  /** Outside the delivery zone: shown, but marked (the address can't be saved there). */
  outside: boolean;
}

let lastSearch = 0;

/**
 * Places matching the text within 25 km of Momu's area: places inside the delivery zone
 * first, then those outside it (marked). At most 6.
 */
export async function searchPlaces(text: string, zones: Zone[]): Promise<FoundPlace[]> {
  const wait = lastSearch + MIN_GAP_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastSearch = Date.now();

  const box = boundingBox(zones);
  const params = new URLSearchParams({
    format: 'jsonv2',
    q: text,
    countrycodes: 'in',
    limit: '10',
    'accept-language': 'en',
    ...(box ? { viewbox: box, bounded: '1' } : {}),
  });

  let res: Response;
  try {
    res = await fetch(`${GEOCODER}?${params}`, { headers: { Accept: 'application/json' } });
  } catch {
    throw new Error('Place search is not reachable. Check your internet, or move the map by hand');
  }
  if (!res.ok) throw new Error('Place search is busy. Try again in a moment, or move the map by hand');

  const rows = (await res.json()) as { lat: string; lon: string; name?: string; display_name: string }[];
  return rows
    .map((r) => {
      const parts = r.display_name.split(', ');
      const name = r.name || parts[0] || r.display_name;
      return {
        lat: Number(r.lat),
        lng: Number(r.lon),
        name,
        // Drop the name itself and the country / state / pin code at the end: not useful here.
        detail: parts
          .filter((p) => p !== name && p !== 'India' && p !== 'Rajasthan' && !/^\d{6}$/.test(p))
          .slice(0, 4)
          .join(', '),
        outside: false,
      };
    })
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
    .map((p) => ({ ...p, outside: !insideAnyZone(p, zones) }))
    .sort((a, b) => Number(a.outside) - Number(b.outside)) // keeps the service's order within each group
    // The same place can come back twice (e.g. a building and its grounds): keep one.
    .filter((p, i, all) => all.findIndex((q) => q.name === p.name && near(q, p)) === i)
    .slice(0, 6);
}

/** Within about 100 m of each other. */
const near = (a: LatLng, b: LatLng) => Math.abs(a.lat - b.lat) < 0.001 && Math.abs(a.lng - b.lng) < 0.001;

/** "west,north,east,south": 25 km around each zone's centre, the box the search is limited to. */
function boundingBox(zones: Zone[]): string | null {
  if (zones.length === 0) return null;
  let west = Infinity;
  let east = -Infinity;
  let south = Infinity;
  let north = -Infinity;
  for (const z of zones) {
    const r = Math.max(z.radiusM, PLACE_SEARCH_RADIUS_M);
    const dLat = r / 111_320; // metres per degree of latitude
    const dLng = r / (111_320 * Math.cos((z.center.lat * Math.PI) / 180));
    west = Math.min(west, z.center.lng - dLng);
    east = Math.max(east, z.center.lng + dLng);
    south = Math.min(south, z.center.lat - dLat);
    north = Math.max(north, z.center.lat + dLat);
  }
  return [west, north, east, south].map((n) => n.toFixed(5)).join(',');
}
