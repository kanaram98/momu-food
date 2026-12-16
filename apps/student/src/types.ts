import type {
  AddressLabel,
  AppLanguage,
  Bill,
  ChosenOption,
  ComplaintType,
  LatLng,
  OptionGroup,
  OrderStatus,
} from '@momu/shared';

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
  /** paused = can look around but not order (doc 01 S-AUTH-05). */
  status: 'active' | 'paused' | 'blocked' | 'removed';
  statusReason: string | null;
  /** Money owed to Momu, e.g. a cancel fee (S-ORD-04). */
  dues: { id: string; amountPaise: number; reason: string; createdAt: string; orderId: string }[];
  duesPaise: number;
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
  /** Opening hours "HH:MM" (India time); empty = not set. */
  hours: { open: string; close: string } | null;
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
  /** Half / Full, add-ons (S-BRW-05). Empty = add straight to the cart. */
  optionGroups: OptionGroup[];
}

/** Search results (S-BRW-02): shops first, then dishes with their shop. */
export interface SearchResult {
  shops: ShopListItem[];
  dishes: (MenuItem & {
    shop: { id: string; name: string; canOrder: boolean; delivery: ShopCard['delivery'] };
  })[];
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

/** The cart checked by the server (doc 01 S-CART-02, 03). Nothing is saved yet. */
export interface Quote {
  shop: { id: string; name: string };
  lines: {
    menuItemId: string;
    optionIds: string[];
    options: { group: string; name: string; pricePaise: number }[];
    name: string;
    isVeg: boolean;
    unitPaise: number;
    qty: number;
    linePaise: number;
    /** null = can be ordered. */
    unavailable: 'removed' | 'out_of_stock' | 'options' | null;
    optionsProblem: string | null;
  }[];
  bill: QuoteBill;
  cod: { allowed: true } | { allowed: false; reason: string };
  /** Shop to the delivery pin by road (estimate), when both are known. */
  tripMeters: number | null;
  /** What stops the order now (shop closed, out of stock, limits...). Empty = can be placed. */
  problems: { code: string; message: string }[];
  canPlace: boolean;
}

/** The cart's bill, with old dues added and Momu credit taken off (S-CART-05). */
export interface QuoteBill extends Bill {
  /** Food, packaging, fees and GST: before dues and credit. */
  subtotal: number;
  dues: number;
  duesLines: { reason: string; amountPaise: number }[];
  creditUsed: number;
  creditBalance: number;
  /** What the student pays. */
  total: number;
}

export type CreditKind = 'refund' | 'late_credit' | 'goodwill_credit' | 'promo_credit' | 'used' | 'given_back';
export type ComplaintStatus = 'open' | 'auto_approved' | 'auto_rejected' | 'approved' | 'rejected' | 'withdrawn';

/** A complaint on an order (S-HELP-01). */
export interface OrderComplaint {
  id: string;
  type: ComplaintType;
  text: string | null;
  itemIds: string[];
  status: ComplaintStatus;
  refundPaise: number;
  refundTo: 'credit' | 'bank' | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  hasPhoto: boolean;
}

/** Momu credit and dues (S-WAL-01, S-WAL-02). */
export interface Wallet {
  balancePaise: number;
  entries: { id: string; kind: CreditKind; amountPaise: number; note: string; createdAt: string; order: { id: string; orderNo: string } | null }[];
  dues: { id: string; amountPaise: number; reason: string; createdAt: string; orderId: string }[];
  duesPaise: number;
}

/** An order as the student sees it. */
export interface Order {
  id: string;
  orderNo: string;
  status: OrderStatus;
  paymentMethod: 'cod' | 'online';
  paymentStatus: string;
  dropSnapshot: {
    label?: AddressLabel;
    line: string;
    landmark?: string;
    riderNote?: string;
    pin: LatLng;
  };
  /** The student's pin (empty on orders from before pins). */
  dropLat?: number | null;
  dropLng?: number | null;
  tripMeters: number | null;
  studentNote: string | null;
  prepMin: number | null;
  itemsPaise: number;
  packagingPaise: number;
  gstFoodPaise: number;
  deliveryFeePaise: number;
  deliveryGstPaise: number;
  platformFeePaise: number;
  platformGstPaise: number;
  /** Old fees collected with this order. */
  duesPaise: number;
  /** Momu credit used. */
  creditUsedPaise: number;
  grandTotalPaise: number;
  placedAt: string;
  acceptedAt: string | null;
  readyAt: string | null;
  riderAssignedAt: string | null;
  pickedAt: string | null;
  /** The rider reached the pin. */
  arrivedAt: string | null;
  deliveredAt: string | null;
  closedAt: string | null;
  /** The latest time told at order time (+ "Need more time"). */
  promisedAt: string | null;
  extraPrepMin: number;
  /** The shop asked to remove out-of-stock items: answer before changeAnswerBy. */
  changeAskedAt: string | null;
  changeAnswerBy: string | null;
  cancelledBy: string | null;
  cancelReason: string | null;
  /** lat/lng: the shop on the live map. */
  shop: { id: string; name: string; lat?: number | null; lng?: number | null };
  items: OrderLine[];
  /** The 4-digit code for the rider, while the order is on its way (S-ORD-02). */
  deliveryCode: string | null;
  /** While the order is on its way. */
  rider: {
    name: string;
    phone: string;
    code: string;
    /** The rider's live place (null when too old or not sent yet), where they are going, minutes to get there. */
    location?: { lat: number; lng: number; at: string } | null;
    goingTo?: 'shop' | 'you' | null;
    etaMin?: number | null;
  } | null;
  /** Past the promised time. */
  late: boolean;
  /** Credit added because of this order (late delivery, refund, given back). */
  credits: { kind: CreditKind; amountPaise: number; note: string; createdAt: string }[];
  complaint: OrderComplaint | null;
  /** A complaint can be raised until then; canComplain = now, and none is open. */
  complaintOpenUntil: string | null;
  canComplain: boolean;
  /** What cancelling now costs; null = can't cancel now. */
  cancelFeePaise: number | null;
}

export interface OrderLine {
  id: string;
  menuItemId: string | null;
  name: string;
  isVeg: boolean;
  unitPaise: number;
  qty: number;
  linePaise: number;
  options: ChosenOption[];
  removeAsked: boolean;
  removedAt: string | null;
}
