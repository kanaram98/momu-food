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
}
