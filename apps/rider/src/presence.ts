import { useEffect } from 'react';
import { AppState } from 'react-native';
import type { RiderState } from '@momu/shared';
import { currentLocation } from './location';
import { sendLocation } from './queries';

const EVERY_MS = 45_000; // doc 03 section 10: every 30-60 seconds while Available

/**
 * While the rider is Available and the app is open, send the phone's location every
 * 45 seconds, so Momu can offer nearby orders and knows the rider is still there.
 * Never while Busy or Offline. Sending with the app closed comes in Phase R5.
 */
export function usePresence(state: RiderState | undefined) {
  useEffect(() => {
    if (state !== 'available') return;
    let stopped = false;

    const tick = async () => {
      if (stopped || AppState.currentState !== 'active') return;
      const r = await currentLocation();
      if (!stopped && 'fix' in r) await sendLocation(r.fix).catch(() => undefined);
    };

    void tick();
    const timer = setInterval(() => void tick(), EVERY_MS);
    // Send at once when the rider comes back to the app.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void tick());
    return () => {
      stopped = true;
      clearInterval(timer);
      sub.remove();
    };
  }, [state]);
}
