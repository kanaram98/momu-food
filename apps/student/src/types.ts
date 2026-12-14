import type { AddressLabel, AppLanguage, LatLng } from '@momu/shared';

/** What the API sends back. Kept by hand to match apps/api; money is always in paise. */

/** The logged-in student (doc 01 S-AUTH-03, 04). */
export interface Profile {
  id: string;
  phone: string;
  name: string | null; // empty until the first-time profile
  secondPhone: string | null;
  language: AppLanguage;
  termsVersion: string;
  /** True until a name is given and the current Terms and Privacy Policy are accepted. */
  needsSetup: boolean;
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

/** In the shop list only: for the veg-only switch and the category chips (S-BRW-03). */
export interface ShopListItem extends ShopCard {
  hasVeg: boolean;
  categories: string[];
}

export interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  pricePaise: number;
  isVeg: boolean;
  inStock: boolean;
}

/** Search results (S-BRW-02): shops first, then dishes with their shop. */
export interface SearchResult {
  shops: ShopListItem[];
  dishes: (MenuItem & { shop: { id: string; name: string; canOrder: boolean; delivery: ShopCard['delivery'] } })[];
}

export interface ShopMenu extends ShopCard {
  packagingPaise: number;
  categories: { id: string; name: string; items: MenuItem[] }[];
}

/** A service area: centre point and radius in metres. */
export interface Zone {
  id: string;
  name: string;
  center: LatLng;
  radiusM: number;
}
