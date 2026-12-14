import * as Location from 'expo-location';
import type { LatLng } from '@momu/shared';
import { TEST_LOCATION, TEST_MODE } from './config';
import { load, save } from './storage';

export type Fix = LatLng & { accuracyM?: number };

/**
 * Test builds only: "pretend to be in Achrol". The test server is used from anywhere, but
 * offers go only to riders within 3 km of a shop, and Arrived/Delivered need the rider
 * within 200 m. With this on (the default in test builds), the app reports the test place
 * (Amity Gate 2), or the shop or drop point during a delivery. Real builds never do this.
 */
const TEST_KEY = 'momu.rider.testLocation';
let pretend = TEST_MODE;

export async function loadTestLocation() {
  if (TEST_MODE) pretend = (await load(TEST_KEY)) !== '0';
  return pretend;
}
export async function setTestLocation(on: boolean) {
  pretend = TEST_MODE && on;
  await save(TEST_KEY, on ? '1' : '0');
}
export const testLocationOn = () => TEST_MODE && pretend;

/**
 * The phone's current position. Asks for permission the first time.
 * `near`: in test builds with "pretend" on, the place to report instead (e.g. the shop).
 * Background location ("Allow all the time") comes in Phase R5.
 */
export async function currentLocation(near?: LatLng | null): Promise<{ fix: Fix } | { error: string }> {
  if (testLocationOn()) return { fix: { ...(near ?? TEST_LOCATION), accuracyM: 10 } };
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') {
      return { error: 'Location is off for Momu Rider. Allow location to go Available' };
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return {
      fix: {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracyM: pos.coords.accuracy == null ? undefined : Math.round(pos.coords.accuracy),
      },
    };
  } catch {
    return { error: 'Could not find your location. Turn on GPS and try again' };
  }
}

/**
 * Where to put the rider's dot on the map, without asking for permission (Home opens
 * quietly). Test builds with "pretend" on: the test place. Otherwise the phone's last known
 * position, or null if location was never allowed.
 */
export async function knownLocation(near?: LatLng | null): Promise<LatLng | null> {
  if (testLocationOn()) return near ?? TEST_LOCATION;
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const pos = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return { lat: pos.coords.latitude, lng: pos.coords.longitude };
  } catch {
    return null;
  }
}
