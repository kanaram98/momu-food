import * as Location from 'expo-location';
import type { LatLng } from '@momu/shared';

export type Fix = LatLng & { accuracyM?: number };

/**
 * The phone's current position. Asks for permission the first time.
 * Background location ("Allow all the time") comes in Phase R5.
 */
export async function currentLocation(): Promise<{ fix: Fix } | { error: string }> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') {
      return { error: 'Location is off for Momu Rider. Allow location to go Available' };
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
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
