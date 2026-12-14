import { useQuery } from '@tanstack/react-query';
import type { LatLng } from '@momu/shared';
import { api } from './api';
import type { Address, Me, ShopCard, ShopMenu } from './types';

/** All API reads and writes of the student app, in one place. */

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api<Me>('/auth/me') });

/** Saved addresses, the default one first. */
export const useAddresses = () => useQuery({ queryKey: ['addresses'], queryFn: () => api<Address[]>('/addresses') });

/** The address in use: the default one (choosing another on Home comes later in Phase S1). */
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
    queryFn: () => api<ShopCard[]>(`/shops${pinQuery(pin)}`),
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
