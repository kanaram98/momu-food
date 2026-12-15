import { useEffect, useState } from 'react';
import type { LatLng } from '@momu/shared';
import { knownLocation } from '../location';

/**
 * The rider's dot on the map, looked up quietly (no permission pop-up) every `everySec`.
 * `near`: in test builds with "pretend" on, the place the rider is heading to.
 */
export function useHere(near: LatLng | null, everySec: number, refresh: unknown = null) {
  const [here, setHere] = useState<LatLng | null>(null);
  useEffect(() => {
    let stop = false;
    const look = () => void knownLocation(near).then((p) => !stop && setHere(p));
    look();
    const t = setInterval(look, everySec * 1000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [near?.lat, near?.lng, everySec, refresh]); // eslint-disable-line react-hooks/exhaustive-deps
  return [here, setHere] as const;
}
