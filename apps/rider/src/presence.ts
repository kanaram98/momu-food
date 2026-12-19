import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { RIDER_RULES, type LatLng, type RiderState } from '@momu/shared';
import { currentLocation } from './location';
import { sendLocation } from './queries';

/**
 * While the app is open, send the phone's location (doc 03 R-LOC-01):
 * - every 45 seconds while Available, so Momu can offer nearby orders;
 * - every 7 seconds while carrying a Momu order (also when Busy).
 * Never while Busy or Offline with no Momu order. With the app in the background, background.ts
 * takes over.
 * `near` is only used by test builds that pretend to be in Achrol (see location.ts).
 */
export function usePresence(state: RiderState | undefined, onOrder: boolean, near?: LatLng | null) {
  const nearRef = useRef(near);
  nearRef.current = near;
  const sharing = state === 'available' || onOrder;
  const everyMs = (onOrder ? RIDER_RULES.locationEverySecOnOrder : RIDER_RULES.locationEverySecAvailable) * 1000;

  useEffect(() => {
    if (!sharing) return;
    let stopped = false;

    const tick = async () => {
      if (stopped || AppState.currentState !== 'active') return;
      const r = await currentLocation(nearRef.current);
      if (!stopped && 'fix' in r) await sendLocation(r.fix).catch(() => undefined);
    };

    void tick();
    const timer = setInterval(() => void tick(), everyMs);
    // Send at once when the rider comes back to the app.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void tick());
    return () => {
      stopped = true;
      clearInterval(timer);
      sub.remove();
    };
  }, [sharing, everyMs]);
}
