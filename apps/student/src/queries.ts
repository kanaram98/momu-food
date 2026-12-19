import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  isFinished,
  SEARCH_MIN_LETTERS,
  type AddressInput,
  type ComplaintInput,
  type LatLng,
  type PlaceOrderRequest,
  type ProfileInput,
  type QuoteRequest,
  type StudentCancelReason,
} from '@momu/shared';
import { api, API_URL, getToken } from './api';
import type {
  Address,
  Order,
  Profile,
  Quote,
  SearchResult,
  ShopListItem,
  ShopMenu,
  Wallet,
  Zone,
} from './types';

/** All API reads and writes of the student app, in one place. */

/** The logged-in student. needsSetup = show the first-time profile screen. */
export const useProfile = () =>
  useQuery({ queryKey: ['profile'], queryFn: () => api<Profile>('/profile') });

/** A profile write; the answer is the updated profile, so it replaces the saved one at once. */
function useProfileWrite<TVars>(fn: (v: TVars) => Promise<Profile>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: (p) => qc.setQueryData(['profile'], p) });
}

/** First-time profile: name, second phone, language and the accepted terms (S-AUTH-03). */
export const useSetupProfile = () =>
  useProfileWrite((body: ProfileInput & { acceptTerms: boolean }) =>
    api<Profile>('/profile/setup', { method: 'POST', body }),
  );

/** Edit name, second phone and language (S-AUTH-04). */
export const useUpdateProfile = () =>
  useProfileWrite((body: ProfileInput) => api<Profile>('/profile', { method: 'PATCH', body }));

/** Saved addresses, the default one first. */
export const useAddresses = () =>
  useQuery({ queryKey: ['addresses'], queryFn: () => api<Address[]>('/addresses') });

/** The address in use: the default one (switched on the My addresses screen). */
export const useAddressInUse = () => {
  const q = useAddresses();
  return { ...q, data: q.data?.find((a) => a.isDefault) ?? q.data?.[0] ?? null };
};

/** "?lat=..&lng=.." for the address in use, so the API can work out distance and time. */
const pinQuery = (pin?: LatLng | null) => (pin ? `?lat=${pin.lat}&lng=${pin.lng}` : '');

/** Shops that deliver to the address in use. Refreshed every 30 seconds (open, busy, full). */
export const useShops = (pin: LatLng | null | undefined, enabled = true) =>
  useQuery({
    queryKey: ['shops', pin?.lat, pin?.lng],
    queryFn: () => api<ShopListItem[]>(`/shops${pinQuery(pin)}`),
    enabled,
    refetchInterval: 30_000,
  });

/** One shop and its menu. */
export const useShop = (id: string, pin: LatLng | null | undefined, enabled = true) =>
  useQuery({
    queryKey: ['shop', id, pin?.lat, pin?.lng],
    queryFn: () => api<ShopMenu>(`/shops/${id}${pinQuery(pin)}`),
    enabled,
    refetchInterval: 30_000,
  });

/** Search shop and dish names (at least 2 letters), from shops that deliver to the pin. */
export const useSearch = (text: string, pin: LatLng | null | undefined, enabled = true) => {
  const q = text.trim();
  const params = new URLSearchParams({
    q,
    ...(pin ? { lat: String(pin.lat), lng: String(pin.lng) } : {}),
  });
  return useQuery({
    queryKey: ['search', q.toLowerCase(), pin?.lat, pin?.lng],
    queryFn: () => api<SearchResult>(`/search?${params}`),
    enabled: enabled && q.length >= SEARCH_MIN_LETTERS,
    staleTime: 30_000,
  });
};

/** Where Momu delivers (doc 05 "zones"). Rarely changes, so it is kept for an hour. */
export const useZones = () =>
  useQuery({
    queryKey: ['zones'],
    queryFn: () => api<Zone[]>('/zones'),
    staleTime: 60 * 60 * 1000,
  });

/**
 * An address write. Afterwards the addresses, and everything worked out for the address in
 * use (shops, menus, search), are fetched again.
 */
function useAddressWrite<TVars>(fn: (v: TVars) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      Promise.all(
        ['addresses', 'shops', 'shop', 'search'].map((k) =>
          qc.invalidateQueries({ queryKey: [k] }),
        ),
      ),
  });
}

/** Add (no id) or edit (with id) an address (S-ADDR-01). */
export const useSaveAddress = () =>
  useAddressWrite(({ id, ...body }: AddressInput & { id?: string }) =>
    id
      ? api<Address>(`/addresses/${id}`, { method: 'PUT', body })
      : api<Address>('/addresses', { method: 'POST', body }),
  );

/** Use this address (make it the default, S-ADDR-02). */
export const useSetDefaultAddress = () =>
  useAddressWrite((id: string) => api<Address[]>(`/addresses/${id}/default`, { method: 'POST' }));

export const useDeleteAddress = () =>
  useAddressWrite((id: string) => api<Address[]>(`/addresses/${id}`, { method: 'DELETE' }));

// ---------- Cart and orders (Phase S2) ----------

/**
 * The cart's bill and problems from the server (S-CART-02, 03). Asked again when the cart or
 * address changes, when the student comes back to the app, and every 30 seconds.
 */
export const useQuote = (input: QuoteRequest | null) =>
  useQuery({
    queryKey: ['quote', input],
    queryFn: () => api<Quote>('/orders/quote', { method: 'POST', body: input }),
    enabled: !!input,
    refetchInterval: 30_000,
    placeholderData: (prev) => prev, // keep the old bill on screen while a new one loads
  });

/** Place the order. Afterwards the orders list and the shop (open orders) are fetched again. */
export const usePlaceOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: PlaceOrderRequest) => api<Order>('/orders', { method: 'POST', body }),
    onSuccess: (order) => {
      qc.setQueryData(['order', order.id], order);
      return Promise.all(
        ['orders', 'addresses', 'shops', 'profile', 'wallet'].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      );
    },
  });
};

/** My orders, newest first. Refreshed while any is on its way. */
export const useOrders = () =>
  useQuery({
    queryKey: ['orders'],
    queryFn: () => api<Order[]>('/orders'),
    refetchInterval: (q) => (q.state.data?.some((o) => !isFinished(o.status)) ? 15_000 : false),
  });

/** One order. Refreshed every 10 seconds until it is finished (live push comes later). */
export const useOrder = (id: string) =>
  useQuery({
    queryKey: ['order', id],
    queryFn: () => api<Order>(`/orders/${id}`),
    refetchInterval: (q) => (q.state.data && isFinished(q.state.data.status) ? false : 10_000),
  });

/** An order write: the answer is the updated order. Lists and the profile (dues) are fetched again. */
function useOrderWrite<TVars>(fn: (v: TVars) => Promise<Order>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (order) => {
      qc.setQueryData(['order', order.id], order);
      return Promise.all(
        ['orders', 'addresses', 'profile', 'wallet'].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      );
    },
  });
}

/** Cancel: free before the shop accepts; after that a reason is needed and a fee may apply (S-ORD-04). */
export const useCancelOrder = () =>
  useOrderWrite(({ id, reason }: { id: string; reason?: StudentCancelReason }) =>
    api<Order>(`/orders/${id}/cancel`, { method: 'POST', body: { reason } }),
  );

/** Answer the shop's out-of-stock change: OK without the items, or cancel (S-ORD-05). */
export const useAnswerChange = () =>
  useOrderWrite(({ id, approve }: { id: string; approve: boolean }) =>
    api<Order>(`/orders/${id}/item-change`, { method: 'POST', body: { approve } }),
  );

/** Raise a complaint, up to 30 minutes after delivery (S-HELP-01). */
export const useRaiseComplaint = () =>
  useOrderWrite(({ id, body }: { id: string; body: ComplaintInput }) =>
    api<Order>(`/orders/${id}/complaint`, { method: 'POST', body }),
  );

/** The photo sent with a complaint, as a page-local URL (the request needs the login). */
export const useComplaintPhoto = (complaintId: string | null) =>
  useQuery({
    queryKey: ['complaint-photo', complaintId],
    enabled: !!complaintId,
    staleTime: Infinity,
    queryFn: async () => {
      const res = await fetch(`${API_URL}/v1/orders/complaints/${complaintId}/photo`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error('Photo not found');
      return URL.createObjectURL(await res.blob());
    },
  });

/** Momu credit and dues (S-WAL-01, S-WAL-02). */
export const useWallet = () => useQuery({ queryKey: ['wallet'], queryFn: () => api<Wallet>('/wallet') });

/** Logs "called the rider" on the order (the call itself is the phone's dialer). */
export const logRiderCall = (id: string) =>
  api(`/orders/${id}/call-rider`, { method: 'POST' }).catch(() => undefined);

/** A fresh OTP to the login number, e.g. before deleting the account (S-AUTH-06). */
export const useRequestOtp = () =>
  useMutation({
    mutationFn: (phone: string) =>
      api<{ sent: boolean; demoCode?: string }>('/auth/otp/request', {
        method: 'POST',
        body: { phone, app: 'student' },
      }),
  });

export const useDeleteAccount = () =>
  useMutation({
    mutationFn: (code: string) =>
      api<{ deleted: true }>('/profile/delete', { method: 'POST', body: { code } }),
  });

export const useReportProblem = () =>
  useMutation({
    mutationFn: (text: string) => api('/profile/problems', { method: 'POST', body: { text } }),
  });
