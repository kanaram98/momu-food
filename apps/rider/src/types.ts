import type { KycStatus, RiderState, RiderStep } from '@momu/shared';

/** GET /v1/rider/me */
export interface RiderMe {
  id: string;
  name: string | null;
  phone: string;
  code: string;
  state: RiderState;
  paused: boolean;
  pauseReason: string | null;
  kycStatus: KycStatus;
  bikeNo: string;
  upiId: string;
  emergencyPhone: string;
  cashLimitPaise: number;
  lastSeenAt: string | null;
  canGoAvailable: boolean;
  today: { orders: number; earningsPaise: number };
  cashHeldPaise: number;
  heading: Heading | null;
  /** App updates (R-APP-01). Missing on an API from before the update check. */
  app?: AppInfo;
}

export interface AppInfo {
  version: string | null;
  minVersion: string | null;
  latestVersion: string | null;
  downloadUrl: string | null;
  /** Too old: must update before going Available. */
  updateRequired: boolean;
  /** A newer app is out; this one still works. */
  updateAvailable: boolean;
}

/** "Heading to" (doc 03 R-HEAD-01): clears itself at `until`. */
export interface Heading {
  areaId: string;
  name: string;
  until: string;
}

export interface Area {
  id: string;
  name: string;
  /** Centre and size, to draw the area on the map. */
  lat: number;
  lng: number;
  radiusM: number;
}

/** An order offer (doc 03 R-OFFER-01). */
export interface Offer {
  id: string;
  expiresAt: string;
  secondsLeft: number;
  pay: { totalPaise: number; basePaise: number; extraKm: number; extraKmPaise: number; bonusPaise: number };
  routeMatch: boolean;
  routeArea: string | null;
  cashToCollectPaise: number;
  itemCount: number;
  /** Minutes until the food is ready; 0 = ready now; null = not known. */
  readyInMin: number | null;
  shop: { name: string; addressText: string; riderMeters: number; lat: number | null; lng: number | null };
  drop: { line: string; area: string | null; tripMeters: number | null; lat: number | null; lng: number | null };
}

/** An order the rider has accepted and not yet delivered (doc 03 section 5.4). */
export interface ActiveOrder {
  id: string;
  orderNo: string;
  status: 'accepted' | 'ready' | 'picked_up';
  step: RiderStep;
  payPaise: number;
  cashToCollectPaise: number;
  itemCount: number;
  items: { name: string; qty: number }[];
  readyInMin: number | null;
  readyAt: string | null;
  shop: { name: string; addressText: string; lat: number | null; lng: number | null };
  drop: {
    line: string;
    area: string | null;
    tripMeters: number | null;
    lat: number | null;
    lng: number | null;
    /** Only after pick up. */
    landmark: string | null;
    riderNote: string | null;
    studentNote: string | null;
  };
  /** Only after pick up. */
  studentFirstName: string | null;
  arrivedAt: string | null;
  otpTriesLeft: number;
  unreachableAt: string | null;
  waitUntil: string | null;
  studentCalls: number;
}

/** An order taken away before pick up (cancelled by the student, shop or Momu). */
export interface CancelledNotice {
  id: string;
  orderNo: string;
  shopName: string;
  reason: string | null;
  at: string;
}

/** GET /v1/rider/work */
export interface Work {
  serverTime: string;
  offer: Offer | null;
  orders: ActiveOrder[];
  cancelled: CancelledNotice[];
}

/** A finished order in History and on the Money tab (GET /v1/rider/history, /earnings). No student details. */
export interface PastOrder {
  id: string;
  orderNo: string;
  status: 'delivered' | 'undelivered' | 'cancelled';
  closedAt: string;
  shopName: string;
  dropArea: string | null;
  tripMeters: number | null;
  payPaise: number;
  /** Cash taken from the student on this order (cash on delivery). */
  cashCollectedPaise: number;
}

/** GET /v1/rider/history: newest first; `nextBefore` asks for the next page, null at the end. */
export interface HistoryPage {
  orders: PastOrder[];
  nextBefore: string | null;
}

/** GET /v1/rider/earnings: today's pay with each order, this week day by day, cash held. */
export interface Earnings {
  today: { date: string; orders: number; payPaise: number; list: PastOrder[] };
  /** Weeks start on Monday; `days` runs from Monday up to today. */
  week: { from: string; orders: number; payPaise: number; days: { date: string; orders: number; payPaise: number }[] };
  cashHeldPaise: number;
  cashLimitPaise: number;
}
