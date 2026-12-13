import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type { MenuCategory, ShopMe, ShopOrder } from './types';

/** All API reads and writes of the shop app, in one place. */

export const useMe = () =>
  useQuery({ queryKey: ['me'], queryFn: () => api<ShopMe>('/partner/me'), refetchInterval: 15_000 });

export const useMenu = () => useQuery({ queryKey: ['menu'], queryFn: () => api<MenuCategory[]>('/partner/menu') });

/** New orders show up by asking every 5 seconds (live alerts come later with push). */
export const useOrders = (view: 'active' | 'history') =>
  useQuery({
    queryKey: ['orders', view],
    queryFn: () => api<ShopOrder[]>(`/partner/orders?view=${view}`),
    refetchInterval: view === 'active' ? 5_000 : false,
  });

export const useOrder = (id: string) =>
  useQuery({ queryKey: ['order', id], queryFn: () => api<ShopOrder>(`/partner/orders/${id}`), refetchInterval: 5_000 });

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

export const useReady = () =>
  useWrite((id: string) => api(`/partner/orders/${id}/ready`, { method: 'POST' }), [...orderLists, ['order']]);
