import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { PlaceSearchBox } from './PlaceSearchBox';
import { round6, ZONE_COLOR, type PinMapProps } from './types';

/**
 * Map images. OpenStreetMap's free map service needs no account, but is only meant for light
 * use: before the pilot the owner picks a maps service (doc 08: Ola Maps or MapTiler) and
 * sets VITE_MAP_TILES and VITE_MAP_ATTRIBUTION to it. Nothing else changes.
 */
const TILES = import.meta.env.VITE_MAP_TILES ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION =
  import.meta.env.VITE_MAP_ATTRIBUTION ??
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

/**
 * The free map (Leaflet + OpenStreetMap), used when no Google Maps key is set, with "Search a
 * place" (OpenStreetMap's free place search, see placeSearch.ts) above it. Pin fixed in
 * the middle (doc 01 S-ADDR-01): the student moves the map until the pin sits on the exact
 * meeting point. Same effect as dragging a pin, easier on a phone.
 */
export default function OsmPinMap({ start, target, zones, locked, onMove, onUserDrag }: PinMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const accuracy = useRef<L.Circle | null>(null);
  // Always call the newest callbacks without rebuilding the map.
  const handlers = useRef({ onMove, onUserDrag });
  handlers.current = { onMove, onUserDrag };

  // Build the map once.
  useEffect(() => {
    const m = L.map(box.current!, { zoomControl: true, attributionControl: true }).setView(
      [start.lat, start.lng],
      start.zoom ?? 16,
    );
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(m);
    const report = () => {
      const c = m.getCenter();
      handlers.current.onMove({ lat: round6(c.lat), lng: round6(c.lng) });
    };
    m.on('move', report);
    m.on('dragstart', () => handlers.current.onUserDrag?.());
    report();
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []); // built once on purpose: later moves come through `target`

  // The service zones, drawn as dashed circles.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const layers = zones.map((z) =>
      L.circle([z.center.lat, z.center.lng], {
        radius: z.radiusM,
        color: ZONE_COLOR,
        weight: 2,
        dashArray: '6 6',
        fill: false,
        interactive: false,
      }).addTo(m),
    );
    return () => layers.forEach((l) => l.remove());
  }, [zones]);

  // Move to a new target (e.g. current location) and show its accuracy circle.
  useEffect(() => {
    const m = map.current;
    if (!m || !target) return;
    m.setView([target.lat, target.lng], target.zoom ?? 18);
    accuracy.current?.remove();
    accuracy.current = target.accuracyM
      ? L.circle([target.lat, target.lng], {
          radius: target.accuracyM,
          color: ZONE_COLOR,
          weight: 1,
          fillOpacity: 0.12,
          interactive: false,
        }).addTo(m)
      : null;
  }, [target]);

  // Lock or unlock moving the map.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const parts = [m.dragging, m.touchZoom, m.scrollWheelZoom, m.doubleClickZoom, m.boxZoom, m.keyboard];
    parts.forEach((p) => (locked ? p.disable() : p.enable()));
  }, [locked]);

  return (
    <div className="stack tight">
      {!locked && (
        <PlaceSearchBox
          zones={zones}
          onPick={(p) => {
            handlers.current.onUserDrag?.(); // a searched place has no GPS accuracy
            accuracy.current?.remove();
            accuracy.current = null;
            map.current?.setView([p.lat, p.lng], 18);
          }}
        />
      )}
      <div className={locked ? 'pin-map locked' : 'pin-map'}>
        <div ref={box} className="pin-map-canvas" />
        <div className="pin" aria-hidden />
      </div>
    </div>
  );
}
