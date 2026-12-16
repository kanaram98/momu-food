/** Shapes of the API answers the shop app uses (see apps/api/src/partner). Money in paise. */

export interface ShopMe {
  id: string;
  name: string;
  phone: string;
  addressText: string;
  status: 'pending' | 'active' | 'paused' | 'removed';
  isOpen: boolean;
  packagingPaise: number;
  avgPrepMin: number;
  maxOpenOrders: number | null;
  busy: { extraMin: number; until: string } | null;
  staffRole: 'owner' | 'staff';
  openOrders: number;
  /** Opening hours, "HH:MM" India time; empty = not set (doc 02 P-PROF-01). */
  openTime: string | null;
  closeTime: string | null;
}

export interface OptionChoice {
  id: string;
  name: string;
  pricePaise: number;
}

/** e.g. Size (choose 1): Half / Full; Add-ons (up to 3). */
export interface OptionGroup {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  choices: OptionChoice[];
}

export interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  pricePaise: number;
  isVeg: boolean;
  inStock: boolean;
  sort: number;
  optionGroups: OptionGroup[];
}

export interface MenuCategory {
  id: string;
  name: string;
  sort: number;
  active: boolean;
  items: MenuItem[];
}

export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'ready'
  | 'picked_up'
  | 'delivered'
  | 'undelivered'
  | 'rejected'
  | 'cancelled'
  | 'expired';

export interface ShopOrder {
  id: string;
  /** A packing photo was taken at Ready (P-ORD-08). */
  hasPackingPhoto: boolean;
  /** Demo build only: the photo itself. */
  demoPackingPhotoUrl?: string;
  orderNo: string;
  status: OrderStatus;
  paymentMethod: 'cod' | 'online';
  studentNote: string | null;
  prepMin: number | null;
  /** "Need more time": 0 or 10. */
  extraPrepMin: number;
  itemsPaise: number;
  packagingPaise: number;
  placedAt: string;
  acceptedAt: string | null;
  readyAt: string | null;
  riderAssignedAt: string | null;
  riderAtShopAt: string | null;
  pickedAt: string | null;
  closedAt: string | null;
  /** Items were removed and the student has not answered yet. */
  changeAskedAt: string | null;
  changeAnswerBy: string | null;
  cancelledBy: string | null;
  cancelReason: string | null;
  studentFirstName: string;
  /** First name of the staff member who accepted it. */
  acceptedBy: string | null;
  rider: {
    name: string;
    code: string;
    atShop: boolean;
    etaMin: number | null;
    /** The rider's live place while coming for pick up (null when old, at the shop or after pick up). */
    location?: { lat: number; lng: number; at: string } | null;
  } | null;
  /** The shop's own map point, for the rider map. */
  shopPoint?: { lat: number; lng: number } | null;
  answerBy: string | null;
  readyBy: string | null;
  items: OrderLine[];
}

export interface OrderLine {
  id: string;
  name: string;
  isVeg: boolean;
  unitPaise: number;
  qty: number;
  linePaise: number;
  options: { name: string; pricePaise: number }[];
  /** The shop asked to remove it (out of stock). */
  removeAsked: boolean;
  /** Removed with the student's OK. */
  removedAt: string | null;
}

export interface HistoryFilter {
  q?: string;
  from?: string;
  to?: string;
}

/** Doc 02 P-MONEY: the owner's Earnings screen (GET /partner/earnings). Amounts in paise. */
export type EarningsPeriod = 'today' | 'week' | 'month';

export interface ShopPayout {
  id: string;
  amountPaise: number;
  periodFrom: string;
  periodTo: string;
  status: 'pending' | 'paid' | 'failed' | 'cancelled';
  utrRef: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface EarningsOrder {
  id: string;
  orderNo: string;
  deliveredAt: string;
  foodPaise: number;
  packagingPaise: number;
  commissionPercent: number;
  commissionPaise: number;
  gstOnCommissionPaise: number;
  refundPaise: number;
  deliveryPayPaise: number;
  shopSharePaise: number;
}

export interface ShopEarnings {
  period: EarningsPeriod;
  from: string;
  summary: {
    orders: number;
    salesPaise: number;
    commissionPaise: number;
    gstOnCommissionPaise: number;
    deliveryPayPaise: number;
    refundsPaise: number;
    cancelFeesPaise: number;
    netPaise: number;
  };
  savings: { momuPaise: number; bigAppPaise: number; bigAppPercent: number };
  /** What Momu owes the shop now; below zero = the shop owes Momu. */
  owedPaise: number;
  payouts: ShopPayout[];
  orders: EarningsOrder[];
}
