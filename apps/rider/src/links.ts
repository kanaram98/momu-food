import { Linking } from 'react-native';
import type { LatLng } from '@momu/shared';

/** "Navigate" (doc 03 R-ORD-02): opens Google Maps with the place as the destination. */
export function openMaps(to: LatLng) {
  void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${to.lat},${to.lng}&travelmode=driving`);
}
