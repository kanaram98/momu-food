import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { SEARCH_MIN_LETTERS, type LatLng, type ProfileInput } from '@momu/shared';
import { api } from './api';
import type { Address, Profile, SearchResult, ShopListItem, ShopMenu } from './types';

/** All API reads and writes of the student app, in one place. */

/** The logged-in student. needsSetup = show the first-time profile screen. */
export const useProfile = () => useQuery({ queryKey: ['profile'], queryFn: () => api<Profile>('/profile') });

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
  const params = new URLSearchParams({ q, ...(pin ? { lat: String(pin.lat), lng: String(pin.lng) } : {}) });
  return useQuery({
    queryKey: ['search', q.toLowerCase(), pin?.lat, pin?.lng],
    queryFn: () => api<SearchResult>(`/search?${params}`),
    enabled: enabled && q.length >= SEARCH_MIN_LETTERS,
    staleTime: 30_000,
  });
};
