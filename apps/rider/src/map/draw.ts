import type { StyleProp, ViewStyle } from 'react-native';
import { colors } from '@momu/tokens';

export type MapPoint = { lat: number; lng: number };
/** me = the rider (blue dot), shop = pick-up (green pin), drop = the student's pin (dark pin). */
export type MapMark = MapPoint & { kind: 'me' | 'shop' | 'drop' };

export type MapProps = {
  marks: MapMark[];
  /** Dashed line through the marks in order (rider → shop → drop). */
  line?: boolean;
  /** A "Heading to" area, drawn as a light circle. */
  area?: (MapPoint & { radiusM: number }) | null;
  /** Space kept free at the bottom (px), e.g. under a card that covers the map. */
  padBottom?: number;
  /** Space kept free at the top (px), e.g. under the floating back and SOS buttons. */
  padTop?: number;
  /** false: a still picture (no drag or zoom), e.g. inside the offer. */
  interactive?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** What is sent to the drawing script (plain JSON, also into the phone's WebView). */
export type MapData = Pick<MapProps, 'marks' | 'line' | 'area' | 'padBottom' | 'padTop'> & { home: MapPoint };

/**
 * The map is Leaflet with free OpenStreetMap pictures (as in the student app). The drawing
 * is plain browser JavaScript, kept as text, so the phone (in a WebView) and the web preview
 * run exactly the same code. It defines momuDraw(L, map, layer, data).
 */
export const DRAW_JS = `
function momuDraw(L, map, layer, d) {
  layer.clearLayers();
  var pts = [];
  if (d.area) {
    L.circle([d.area.lat, d.area.lng], { radius: d.area.radiusM, color: '${colors.brand}', weight: 1.5,
      dashArray: '5 6', fillColor: '${colors.brand}', fillOpacity: 0.08, interactive: false }).addTo(layer);
    // Bounds from the centre and size (the circle can't measure itself before the map has a view).
    var b = L.latLng(d.area.lat, d.area.lng).toBounds(d.area.radiusM * 2);
    pts.push(b.getNorthEast(), b.getSouthWest());
  }
  var line = [];
  (d.marks || []).forEach(function (m) {
    var me = m.kind === 'me';
    var html = me
      ? '<div class="mm-me"><span class="mm-pulse"></span><span class="mm-dot"></span></div>'
      : '<div class="mm-pin mm-' + m.kind + '"><span></span></div>';
    L.marker([m.lat, m.lng], { interactive: false, keyboard: false, zIndexOffset: me ? 1000 : 0,
      icon: L.divIcon({ className: 'mm', html: html, iconSize: me ? [28, 28] : [34, 40], iconAnchor: me ? [14, 14] : [17, 38] })
    }).addTo(layer);
    pts.push(L.latLng(m.lat, m.lng));
    line.push([m.lat, m.lng]);
  });
  if (d.line && line.length > 1) {
    L.polyline(line, { color: '${colors.brandDeep}', weight: 4, opacity: 0.85, dashArray: '1 9', lineCap: 'round', interactive: false }).addTo(layer);
  }
  var pad = { paddingTopLeft: [36, 36 + (d.padTop || 0)], paddingBottomRight: [36, 36 + (d.padBottom || 0)], maxZoom: 16 };
  if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), pad);
  else if (pts.length === 1) map.setView(pts[0], 15);
  else map.setView([d.home.lat, d.home.lng], 13);
}
`;

/** Marker looks (a teardrop pin per place, a pulsing blue dot for the rider). */
export const MAP_CSS = `
.mm { background: none; border: none; }
.mm-pin { width: 34px; height: 34px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); margin: 0 0 6px 0;
  display: flex; align-items: center; justify-content: center; box-shadow: 0 3px 8px rgba(0,0,0,.35); border: 3px solid #fff; box-sizing: border-box; }
.mm-pin span { width: 10px; height: 10px; border-radius: 50%; background: #fff; }
.mm-shop { background: ${colors.brand}; }
.mm-shop span { border-radius: 2px; }
.mm-drop { background: ${colors.ink}; }
.mm-me { position: relative; width: 28px; height: 28px; }
.mm-dot { position: absolute; left: 6px; top: 6px; width: 16px; height: 16px; border-radius: 50%; background: #1A73E8;
  border: 3px solid #fff; box-sizing: border-box; box-shadow: 0 1px 4px rgba(0,0,0,.4); }
.mm-pulse { position: absolute; left: 0; top: 0; width: 28px; height: 28px; border-radius: 50%; background: rgba(26,115,232,.25);
  animation: mmPulse 2s ease-out infinite; }
@keyframes mmPulse { 0% { transform: scale(.6); opacity: 1; } 100% { transform: scale(1.6); opacity: 0; } }
.leaflet-control-attribution { font-size: 9px !important; }
`;

export const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
