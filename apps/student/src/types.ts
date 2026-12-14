import type { AddressLabel, LatLng } from '@momu/shared';

/** What the API sends back. Kept by hand to match apps/api; money is always in paise. */

export interface Me {
  id: string;
  phone: string;
  name: string | null; // empty until the first-time profile (Phase S1)
  role: 'student';
}

export interface Address {
  id: string;
  label: AddressLabel;
  addressLine: string;
  landmark: string | null;
  note: string | null;
  pin: LatLng;
  pinAccuracyM: number | null;
  isDefault: boolean;
  /** An order on the way uses it: cannot be deleted or have its pin moved. */
  inUse: boolean;
}
