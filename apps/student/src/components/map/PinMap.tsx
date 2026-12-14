import { lazy, Suspense, useState } from 'react';
import { Spinner } from '../ui';
import type { PinMapProps } from './types';

export type { MapTarget } from './types';

/**
 * Which map the address form uses:
 * - Google Maps when VITE_GOOGLE_MAPS_KEY is set (in apps/student/.env.local; never committed),
 *   with "Search a place". Needs the owner's OK and a Google Cloud account with billing.
 * - Otherwise the free OpenStreetMap map (no account, light use only).
 * If Google refuses the key or doesn't load, the free map is used instead, so adding an
 * address always works. Only the map in use is downloaded.
 */
const GOOGLE_KEY: string = (import.meta.env.VITE_GOOGLE_MAPS_KEY ?? '').trim();

const GooglePinMap = lazy(() => import('./GooglePinMap'));
const OsmPinMap = lazy(() => import('./OsmPinMap'));

export function PinMap(props: PinMapProps) {
  const [googleFailed, setGoogleFailed] = useState(false);
  const useGoogle = GOOGLE_KEY !== '' && !googleFailed;

  return (
    <Suspense fallback={<div className="pin-map loading"><Spinner /></div>}>
      {useGoogle ? (
        <GooglePinMap {...props} apiKey={GOOGLE_KEY} onFail={() => setGoogleFailed(true)} />
      ) : (
        <OsmPinMap {...props} />
      )}
    </Suspense>
  );
}
