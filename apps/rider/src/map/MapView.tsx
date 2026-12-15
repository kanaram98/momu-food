import { useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { MAP_HOME, MAP_TILES } from '../config';
import { ATTRIBUTION, DRAW_JS, MAP_CSS, type MapData, type MapProps } from './draw';

/**
 * Phone: the map is a small web page in a WebView (Leaflet + free OpenStreetMap pictures),
 * so no Google account or key is needed. Leaflet comes from the unpkg CDN, pinned to 1.9.4
 * with its official fingerprints (integrity), so a changed file is refused.
 * The page says it comes from the Momu test site, as OpenStreetMap asks apps to identify.
 */
const page = (first: MapData, interactive: boolean) => `<!doctype html>
<html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
  integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
  integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
<style>html, body, #map { margin: 0; height: 100%; background: #E8ECE6; } ${MAP_CSS}</style>
</head><body><div id="map"></div><script>
${DRAW_JS}
var on = ${interactive ? 'true' : 'false'};
var map = L.map('map', { zoomControl: false, dragging: on, touchZoom: on, doubleClickZoom: on, scrollWheelZoom: on, boxZoom: false, keyboard: false });
map.attributionControl.setPrefix(false);
L.tileLayer(${JSON.stringify(MAP_TILES)}, { maxZoom: 19, attribution: ${JSON.stringify(ATTRIBUTION)} }).addTo(map);
var layer = L.layerGroup().addTo(map);
window.momuSet = function (d) { momuDraw(L, map, layer, d); };
window.momuSet(${JSON.stringify(first)});
</script></body></html>`;

export function MapView({ marks, line, area, padBottom, padTop, interactive = true, style }: MapProps) {
  // WebView's own typings turn every prop into `never` unless the generic is given.
  const web = useRef<WebView<object>>(null);
  const data: MapData = { marks, line, area, padBottom, padTop, home: MAP_HOME };
  // The page is made once; later changes are sent in, so the map doesn't reload and flash.
  const html = useMemo(() => page(data, interactive), [interactive]); // eslint-disable-line react-hooks/exhaustive-deps
  const json = JSON.stringify(data);
  const send = () => web.current?.injectJavaScript(`window.momuSet && window.momuSet(${json}); true;`);
  useEffect(send, [json]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={[{ overflow: 'hidden', backgroundColor: '#E8ECE6' }, style]} pointerEvents={interactive ? 'auto' : 'none'}>
      <WebView<object>
        ref={web}
        source={{ html, baseUrl: 'https://momu-rider.onrender.com/' }}
        originWhitelist={['*']}
        onLoadEnd={send}
        scrollEnabled={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
        javaScriptEnabled
        style={{ flex: 1, backgroundColor: 'transparent' }}
      />
    </View>
  );
}
