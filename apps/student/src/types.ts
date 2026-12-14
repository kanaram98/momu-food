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

/** A shop as students see it (doc 01 S-BRW-01). */
export interface ShopCard {
  id: string;
  name: string;
  addressText: string;
  isOpen: boolean;
  busy: boolean;
  /** Reached its most open orders: "Not taking orders right now". */
  full: boolean;
  canOrder: boolean;
  vegOnly: boolean;
  distanceM: number | null;
  /** Empty when the student has no address yet. */
  delivery: { minMin: number; maxMin: number } | null;
  deliveryFeePaise: number;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  pricePaise: number;
  isVeg: boolean;
  inStock: boolean;
}

export interface ShopMenu extends ShopCard {
  packagingPaise: number;
  categories: { id: string; name: string; items: MenuItem[] }[];
}
