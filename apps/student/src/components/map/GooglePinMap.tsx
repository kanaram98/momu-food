import { useEffect, useRef, useState } from 'react';
import { PLACE_SEARCH_RADIUS_M, round6, ZONE_COLOR, type PinMapProps } from './types';

/**
 * Google Maps, used when VITE_GOOGLE_MAPS_KEY is set (owner's choice; needs a Google Cloud
 * account with billing). Same pin-in-the-middle map as the free one, plus "Search a place"
 * (doc 01 S-ADDR-01), limited to India and biased to the service area.
 * Typed place names go to Google: part of choosing Google as the maps service.
 * If Google refuses the key or doesn't load, onFail() switches back to the free map.
 */
export default function GooglePinMap({
  apiKey,
  onFail,
  start,
  target,
  zones,
  locked,
  onMove,
  onUserDrag,
}: PinMapProps & { apiKey: string; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const searchBox = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const accuracy = useRef<google.maps.Circle | null>(null);
  const [ready, setReady] = useState(false);
  // Always call the newest callbacks without rebuilding the map.
  const handlers = useRef({ onMove, onUserDrag, onFail });
  handlers.current = { onMove, onUserDrag, onFail };

  // Load Google Maps and build the map and the search box, once.
  useEffect(() => {
    let cancelled = false;
    const listeners: google.maps.MapsEventListener[] = [];
    let search: HTMLElement | null = null;

    // Google calls this when the key is wrong, not allowed for this site, or billing is off.
    window.gm_authFailure = () => handlers.current.onFail();

    loadGoogleMaps(apiKey)
      .then(async () => {
        const [{ Map }, places] = await Promise.all([
          google.maps.importLibrary('maps') as Promise<google.maps.MapsLibrary>,
          google.maps.importLibrary('places') as Promise<google.maps.PlacesLibrary>,
        ]);
        if (cancelled || !box.current) return;

        const m = new Map(box.current, {
          center: { lat: start.lat, lng: start.lng },
          zoom: start.zoom ?? 16,
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: 'greedy', // one finger moves the map: it is the whole point of this screen
          clickableIcons: false,
        });
        const report = () => {
          const c = m.getCenter();
          if (c) handlers.current.onMove({ lat: round6(c.lat()), lng: round6(c.lng()) });
        };
        listeners.push(m.addListener('center_changed', report));
        listeners.push(m.addListener('dragstart', () => handlers.current.onUserDrag?.()));
        report();
        map.current = m;

        // "Search a place": Google's place suggestions, India only, nearby places first.
        const area = zones[0];
        const ac = new places.PlaceAutocompleteElement({
          includedRegionCodes: ['in'],
          ...(area ? { locationBias: { center: area.center, radius: PLACE_SEARCH_RADIUS_M } } : {}),
        });
        ac.setAttribute('placeholder', 'Search a place, e.g. a hostel or PG name');
        ac.addEventListener('gmp-select', (e) => {
          void (async () => {
            const place = (e as google.maps.places.PlacePredictionSelectEvent).placePrediction.toPlace();
            await place.fetchFields({ fields: ['location'] });
            if (!place.location || !map.current) return;
            handlers.current.onUserDrag?.(); // a searched place has no GPS accuracy
            map.current.setCenter(place.location);
            map.current.setZoom(18);
          })();
        });
        searchBox.current?.replaceChildren(ac);
        search = ac;
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) handlers.current.onFail();
      });

    return () => {
      cancelled = true;
      listeners.forEach((l) => l.remove());
      search?.remove();
      map.current = null;
      if (window.gm_authFailure) window.gm_authFailure = undefined;
    };
  }, []); // built once on purpose: later moves come through `target`

  // The service zones, drawn as circles.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const circles = zones.map(
      (z) =>
        new google.maps.Circle({
          map: m,
          center: z.center,
          radius: z.radiusM,
          strokeColor: ZONE_COLOR,
          strokeWeight: 2,
          strokeOpacity: 0.8,
          fillOpacity: 0,
          clickable: false,
        }),
    );
    return () => circles.forEach((c) => c.setMap(null));
  }, [zones, ready]);

  // Move to a new target (e.g. current location) and show its accuracy circle.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !target) return;
    m.setCenter({ lat: target.lat, lng: target.lng });
    m.setZoom(target.zoom ?? 18);
    accuracy.current?.setMap(null);
    accuracy.current = target.accuracyM
      ? new google.maps.Circle({
          map: m,
          center: { lat: target.lat, lng: target.lng },
          radius: target.accuracyM,
          strokeColor: ZONE_COLOR,
          strokeWeight: 1,
          fillColor: ZONE_COLOR,
          fillOpacity: 0.12,
          clickable: false,
        })
      : null;
  }, [target, ready]);

  // Lock or unlock moving the map.
  useEffect(() => {
    if (!map.current || !ready) return;
    map.current.setOptions({ gestureHandling: locked ? 'none' : 'greedy', zoomControl: !locked });
  }, [locked, ready]);

  return (
    <div className="stack tight">
      {!locked && <div ref={searchBox} className="place-search" />}
      <div className={locked ? 'pin-map locked' : 'pin-map'}>
        <div ref={box} className="pin-map-canvas" />
        <div className="pin" aria-hidden />
      </div>
    </div>
  );
}

// ---------- Loading Google Maps (once per page) ----------

declare global {
  interface Window {
    gm_authFailure?: () => void;
    __momuGoogleMapsReady?: () => void;
  }
}

let loading: Promise<void> | null = null;

/** Adds Google's map script to the page the first time; later calls reuse it. */
function loadGoogleMaps(key: string): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    window.__momuGoogleMapsReady = () => resolve();
    const params = new URLSearchParams({
      key,
      v: 'weekly',
      loading: 'async',
      callback: '__momuGoogleMapsReady',
      region: 'IN',
      language: 'en',
    });
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    s.async = true;
    s.onerror = () => {
      loading = null; // allow another try later (e.g. after the internet is back)
      s.remove();
      reject(new Error('Could not load Google Maps'));
    };
    document.head.appendChild(s);
  });
  return loading;
}
