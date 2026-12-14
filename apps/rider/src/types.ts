import type { KycStatus, RiderState } from '@momu/shared';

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
  shop: { name: string; addressText: string; riderMeters: number };
  drop: { line: string; area: string | null; tripMeters: number | null };
}

/** An order the rider has accepted and not yet delivered. */
export interface ActiveOrder {
  id: string;
  orderNo: string;
  status: 'accepted' | 'ready' | 'picked_up';
  payPaise: number;
  cashToCollectPaise: number;
  itemCount: number;
  items: { name: string; qty: number }[];
  readyInMin: number | null;
  shop: { name: string; addressText: string; lat: number | null; lng: number | null };
  drop: { line: string; area: string | null; tripMeters: number | null };
}

/** GET /v1/rider/work */
export interface Work {
  serverTime: string;
  offer: Offer | null;
  orders: ActiveOrder[];
}
