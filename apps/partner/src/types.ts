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
}

export interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  pricePaise: number;
  isVeg: boolean;
  inStock: boolean;
  sort: number;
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
  orderNo: string;
  status: OrderStatus;
  paymentMethod: 'cod' | 'online';
  studentNote: string | null;
  prepMin: number | null;
  itemsPaise: number;
  packagingPaise: number;
  placedAt: string;
  acceptedAt: string | null;
  readyAt: string | null;
  closedAt: string | null;
  cancelledBy: string | null;
  cancelReason: string | null;
  studentFirstName: string;
  answerBy: string | null;
  readyBy: string | null;
  items: { name: string; isVeg: boolean; unitPaise: number; qty: number; linePaise: number }[];
}
