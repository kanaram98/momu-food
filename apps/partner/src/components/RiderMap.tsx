import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/** Free OpenStreetMap pictures, as in the student app (a paid map service may come before launch). */
const TILES = import.meta.env.VITE_MAP_TILES ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION =
  import.meta.env.VITE_MAP_ATTRIBUTION ??
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

type Point = { lat: number; lng: number };

const mark = (cls: string, html: string) =>
  L.divIcon({ className: `live-mark ${cls}`, html, iconSize: [40, 40], iconAnchor: [20, 20] });

/**
 * The rider coming to the shop for pick up (doc 02 P-ORD-05), on the free map. Only the rider
 * and the shop: the shop never sees where the food goes. Fits both once; then the rider glides
 * to each new place.
 */
export default function RiderMap({ rider, shop }: { rider: Point; shop: Point }) {
  const box = useRef<HTMLDivElement>(null);
  const layers = useRef<{ rider: L.Marker; line: L.Polyline } | null>(null);

  useEffect(() => {
    const m = L.map(box.current!, { zoomControl: false, attributionControl: true });
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(m);
    L.marker([shop.lat, shop.lng], {
      icon: mark('shop', '<span aria-hidden>🏪</span>'),
      keyboard: false,
      title: 'Your shop',
    }).addTo(m);
    layers.current = {
      line: L.polyline(
        [
          [rider.lat, rider.lng],
          [shop.lat, shop.lng],
        ],
        {
          color: '#2a1b6e',
          weight: 4,
          opacity: 0.8,
          dashArray: '1 9',
          lineCap: 'round',
          interactive: false,
        },
      ).addTo(m),
      rider: L.marker([rider.lat, rider.lng], {
        icon: mark('rider', '<span aria-hidden>🛵</span>'),
        keyboard: false,
        title: 'The rider',
        zIndexOffset: 1000,
      }).addTo(m),
    };
    m.fitBounds(
      L.latLngBounds([
        [rider.lat, rider.lng],
        [shop.lat, shop.lng],
      ]),
      { padding: [48, 48], maxZoom: 17 },
    );
    return () => {
      m.remove();
      layers.current = null;
    };
  }, []); // built once on purpose: new places come through the effect below

  useEffect(() => {
    const l = layers.current;
    if (!l) return;
    l.rider.setLatLng([rider.lat, rider.lng]);
    l.line.setLatLngs([
      [rider.lat, rider.lng],
      [shop.lat, shop.lng],
    ]);
  }, [rider.lat, rider.lng, shop.lat, shop.lng]);

  return (
    <div
      ref={box}
      className="rider-map"
      role="img"
      aria-label="Map with the rider coming to your shop"
    />
  );
}
