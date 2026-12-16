import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, API_URL, getToken } from './api';
import type { ItemOptionsInput, ItemUpdateInput, ShopProfileInput } from '@momu/shared';
import type { EarningsPeriod, HistoryFilter, MenuCategory, ShopEarnings, ShopMe, ShopOrder } from './types';

/** All API reads and writes of the shop app, in one place. */

export const useMe = () =>
  useQuery({ queryKey: ['me'], queryFn: () => api<ShopMe>('/partner/me'), refetchInterval: 15_000 });

export const useMenu = () => useQuery({ queryKey: ['menu'], queryFn: () => api<MenuCategory[]>('/partner/menu') });

/** New orders show up by asking every 5 seconds. History can be searched (P-ORD-11). */
export const useOrders = (view: 'active' | 'history', filter: HistoryFilter = {}) => {
  const params = new URLSearchParams({ view });
  if (view === 'history') for (const [k, v] of Object.entries(filter)) if (v) params.set(k, v);
  return useQuery({
    queryKey: ['orders', view, view === 'history' ? filter : null],
    queryFn: () => api<ShopOrder[]>(`/partner/orders?${params}`),
    refetchInterval: view === 'active' ? 5_000 : false,
  });
};

export const useOrder = (id: string) =>
  useQuery({ queryKey: ['order', id], queryFn: () => api<ShopOrder>(`/partner/orders/${id}`), refetchInterval: 5_000 });

/** Owner only (doc 02 P-MONEY). Refreshed each minute while open. */
export const useEarnings = (period: EarningsPeriod, enabled: boolean) =>
  useQuery({
    queryKey: ['earnings', period],
    queryFn: () => api<ShopEarnings>(`/partner/earnings?period=${period}`),
    enabled,
    refetchInterval: 60_000,
  });

/** A write that refreshes the given lists when it succeeds. */
function useWrite<TVars>(fn: (v: TVars) => Promise<unknown>, refresh: string[][]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all(refresh.map((key) => qc.invalidateQueries({ queryKey: key }))),
  });
}

export const useUpdateStatus = () =>
  useWrite(
    (body: { isOpen?: boolean; busyExtraMin?: 0 | 10 | 20 | 30; busyForMin?: number; maxOpenOrders?: number | null }) =>
      api('/partner/shop/status', { method: 'PATCH', body }),
    [['me']],
  );

export const useSetStock = () =>
  useWrite(
    ({ id, inStock }: { id: string; inStock: boolean }) =>
      api(`/partner/items/${id}/stock`, { method: 'PATCH', body: { inStock } }),
    [['menu']],
  );

export const useAllInStock = () =>
  useWrite(() => api<{ updated: number }>('/partner/items/all-in-stock', { method: 'POST' }), [['menu']]);

export const useAddItem = () =>
  useWrite(
    (body: { categoryId: string; name: string; pricePaise: number; isVeg: boolean; description?: string }) =>
      api('/partner/items', { method: 'POST', body }),
    [['menu']],
  );

export const useUpdateItem = () =>
  useWrite(
    ({ id, ...body }: ItemUpdateInput & { id: string }) => api(`/partner/items/${id}`, { method: 'PATCH', body }),
    [['menu']],
  );

export const useSetItemOptions = () =>
  useWrite(
    ({ id, groups }: ItemOptionsInput & { id: string }) =>
      api(`/partner/items/${id}/options`, { method: 'PUT', body: { groups } }),
    [['menu']],
  );

export const useOrderCategories = () =>
  useWrite((ids: string[]) => api('/partner/categories/order', { method: 'POST', body: { ids } }), [['menu']]);

export const useUpdateProfile = () =>
  useWrite((body: ShopProfileInput) => api('/partner/shop/profile', { method: 'PATCH', body }), [['me']]);

export const useReportProblem = () =>
  useWrite((text: string) => api('/partner/problems', { method: 'POST', body: { text } }), []);

export const useRemoveItem = () =>
  useWrite((id: string) => api(`/partner/items/${id}`, { method: 'DELETE' }), [['menu']]);

export const useAddCategory = () =>
  useWrite((name: string) => api('/partner/categories', { method: 'POST', body: { name } }), [['menu']]);

export const useUpdateCategory = () =>
  useWrite(
    ({ id, ...body }: { id: string; active?: boolean; name?: string; sort?: number }) =>
      api(`/partner/categories/${id}`, { method: 'PATCH', body }),
    [['menu']],
  );

const orderLists = [['orders'], ['me']];

export const useAccept = () =>
  useWrite(
    ({ id, prepMin }: { id: string; prepMin: number }) =>
      api(`/partner/orders/${id}/accept`, { method: 'POST', body: { prepMin } }),
    [...orderLists, ['order']],
  );

export const useReject = () =>
  useWrite(
    ({ id, reason, note }: { id: string; reason: string; note?: string }) =>
      api(`/partner/orders/${id}/reject`, { method: 'POST', body: { reason, note } }),
    [...orderLists, ['order']],
  );

/** Mark Ready with a camera photo of the sealed packet (P-ORD-08). */
export const useReady = () =>
  useWrite(
    ({ id, packingPhoto }: { id: string; packingPhoto: { mime: 'image/jpeg'; base64: string } }) =>
      api(`/partner/orders/${id}/ready`, { method: 'POST', body: { packingPhoto } }),
    [...orderLists, ['order']],
  );

/** The packing photo of an order, as a page-local URL (the request needs the login). */
export const usePackingPhoto = (order: { id: string; hasPackingPhoto: boolean; demoPackingPhotoUrl?: string }) =>
  useQuery({
    queryKey: ['packing-photo', order.id],
    enabled: order.hasPackingPhoto,
    staleTime: Infinity,
    queryFn: async () => {
      if (order.demoPackingPhotoUrl) return order.demoPackingPhotoUrl;
      const res = await fetch(`${API_URL}/v1/partner/orders/${order.id}/packing-photo`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error('Photo not found');
      return URL.createObjectURL(await res.blob());
    },
  });

export const useMoreTime = () =>
  useWrite((id: string) => api(`/partner/orders/${id}/more-time`, { method: 'POST' }), [...orderLists, ['order']]);

export const useRemoveItems = () =>
  useWrite(
    ({ id, itemIds }: { id: string; itemIds: string[] }) =>
      api(`/partner/orders/${id}/remove-items`, { method: 'POST', body: { itemIds } }),
    [...orderLists, ['order']],
  );

export const useRiderTook = () =>
  useWrite((id: string) => api(`/partner/orders/${id}/picked-up`, { method: 'POST' }), [...orderLists, ['order']]);
