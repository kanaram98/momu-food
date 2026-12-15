import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LatLng } from '@momu/shared';

const TILES = import.meta.env.VITE_MAP_TILES ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION =
  import.meta.env.VITE_MAP_ATTRIBUTION ??
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

export interface LiveRiderMapProps {
  rider: LatLng;
  shop: LatLng | null;
  you: LatLng;
  /** Before pick up the line runs rider → shop → you; after it, rider → you. */
  goingTo: 'shop' | 'you';
}

const mark = (cls: string, html: string) =>
  L.divIcon({ className: `live-mark ${cls}`, html, iconSize: [40, 40], iconAnchor: [20, 20] });
const ICONS = {
  rider: mark('rider', '<span aria-hidden>🛵</span>'),
  shop: mark('shop', '<span aria-hidden>🍲</span>'),
  you: mark('you', '<span aria-hidden>🏠</span>'),
};

/**
 * The rider moving on the free map (doc 01 S-ORD-01), with the shop and the student's pin.
 * The map fits all of them once, and again when the rider picks up; between updates the
 * rider glides to the new place, so the student can still zoom and move the map.
 */
export default function LiveRiderMap({ rider, shop, you, goingTo }: LiveRiderMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layers = useRef<{ rider: L.Marker; shop: L.Marker | null; line: L.Polyline } | null>(null);

  // Build the map once.
  useEffect(() => {
    const m = L.map(box.current!, { zoomControl: false, attributionControl: true });
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(m);
    L.marker([you.lat, you.lng], { icon: ICONS.you, keyboard: false, title: 'Your pin' }).addTo(m);
    layers.current = {
      rider: L.marker([rider.lat, rider.lng], {
        icon: ICONS.rider,
        keyboard: false,
        title: 'Your rider',
        zIndexOffset: 1000,
      }).addTo(m),
      shop: shop
        ? L.marker([shop.lat, shop.lng], {
            icon: ICONS.shop,
            keyboard: false,
            title: 'The shop',
          }).addTo(m)
        : null,
      line: L.polyline([], {
        color: '#2a1b6e',
        weight: 4,
        opacity: 0.8,
        dashArray: '1 9',
        lineCap: 'round',
        interactive: false,
      }).addTo(m),
    };
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      layers.current = null;
    };
  }, []); // built once on purpose: new places come through the effects below

  // The rider's new place, and the dotted line ahead of them.
  useEffect(() => {
    const l = layers.current;
    if (!l) return;
    l.rider.setLatLng([rider.lat, rider.lng]);
    const ahead = goingTo === 'shop' && shop ? [rider, shop, you] : [rider, you];
    l.line.setLatLngs(ahead.map((p) => [p.lat, p.lng] as [number, number]));
    // After pick up the shop is behind the rider: fade it.
    l.shop?.setOpacity(goingTo === 'shop' ? 1 : 0.45);
  }, [rider.lat, rider.lng, goingTo, shop, you]);

  // Fit everything on screen at the start and when the rider picks up the food.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const points = goingTo === 'shop' && shop ? [rider, shop, you] : [rider, you];
    m.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number])), {
      paddingTopLeft: [40, 96], // room for the time card at the top
      paddingBottomRight: [40, 40],
      maxZoom: 17,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the leg changes
  }, [goingTo]);

  return <div ref={box} className="live-map-canvas" aria-label="Map with your rider" role="img" />;
}
