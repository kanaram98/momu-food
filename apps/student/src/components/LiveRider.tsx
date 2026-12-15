import { lazy, Suspense } from 'react';
import type { Order } from '../types';
import { Spinner } from './ui';

const LiveRiderMap = lazy(() => import('./map/LiveRiderMap'));

/** "Updated 20 s ago" for the rider's place. */
function ago(iso: string, now: number) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  return s < 60 ? `${s} s ago` : `${Math.round(s / 60)} min ago`;
}

/**
 * Where the rider is now, while the order is on its way (doc 01 S-ORD-01). Shown only when
 * the rider's phone sent its place in the last few minutes; the map loads only here.
 */
export function LiveRider({ order: o, now }: { order: Order; now: number }) {
  const r = o.rider;
  if (!r?.location || !r.goingTo || o.arrivedAt) return null;
  const pin =
    o.dropLat != null && o.dropLng != null
      ? { lat: o.dropLat, lng: o.dropLng }
      : o.dropSnapshot.pin;
  const shop =
    o.shop.lat != null && o.shop.lng != null ? { lat: o.shop.lat, lng: o.shop.lng } : null;
  const eta =
    r.etaMin == null
      ? r.goingTo === 'shop'
        ? `${r.name} is at the shop`
        : `${r.name} is close`
      : r.goingTo === 'shop'
        ? `${r.name} reaches the shop in about ${r.etaMin} min`
        : `Arriving in about ${r.etaMin} min`;

  return (
    <div className="live-map">
      <Suspense
        fallback={
          <div className="live-map-canvas loading">
            <Spinner />
          </div>
        }
      >
        <LiveRiderMap rider={r.location} shop={shop} you={pin} goingTo={r.goingTo} />
      </Suspense>
      <div className="live-map-chip" aria-live="polite">
        <strong>{eta}</strong>
        <span className="small muted">Updated {ago(r.location.at, now)}</span>
      </div>
    </div>
  );
}
