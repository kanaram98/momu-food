import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MAP_HOME, MAP_TILES } from '../config';
import { ATTRIBUTION, DRAW_JS, MAP_CSS, type MapData, type MapProps } from './draw';

/** Web preview: Leaflet straight in the page, running the same drawing script as the phone. */
// eslint-disable-next-line @typescript-eslint/no-implied-eval
const momuDraw = new Function(`${DRAW_JS}; return momuDraw;`)() as (l: typeof L, map: L.Map, layer: L.LayerGroup, d: MapData) => void;

let cssAdded = false;
function addCss() {
  if (cssAdded || typeof document === 'undefined') return;
  const tag = document.createElement('style');
  tag.textContent = MAP_CSS;
  document.head.appendChild(tag);
  cssAdded = true;
}

export function MapView({ marks, line, area, padBottom, padTop, interactive = true, style }: MapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<{ map: L.Map; layer: L.LayerGroup } | null>(null);

  useEffect(() => {
    addCss();
    const m = L.map(box.current!, {
      zoomControl: false,
      attributionControl: true,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
      boxZoom: false,
      keyboard: false,
    });
    m.attributionControl.setPrefix(false);
    L.tileLayer(MAP_TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(m);
    map.current = { map: m, layer: L.layerGroup().addTo(m) };
    // The box can change size after the first paint (fonts, cards): keep the tiles filled.
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(box.current!);
    return () => {
      resize.disconnect();
      m.remove();
      map.current = null;
    };
  }, [interactive]);

  const key = JSON.stringify({ marks, line, area, padBottom, padTop });
  useEffect(() => {
    if (map.current) momuDraw(L, map.current.map, map.current.layer, { marks, line, area, padBottom, padTop, home: MAP_HOME });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, interactive]);

  return (
    <View style={[{ overflow: 'hidden', backgroundColor: '#ECEAF3' }, style]} accessibilityLabel="Map">
      <div ref={box} style={{ position: 'absolute', inset: 0 }} />
    </View>
  );
}
