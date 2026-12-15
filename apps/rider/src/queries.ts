import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LatLng, RiderState } from '@momu/shared';
import { api } from './api';
import type { Area, Earnings, HistoryPage, RiderMe, Work } from './types';

/** All API reads and writes of the rider app, in one place. */

export const useMe = () =>
  useQuery({ queryKey: ['me'], queryFn: () => api<RiderMe>('/rider/me'), refetchInterval: 15_000 });

export function useSetState() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { state: RiderState; location?: LatLng }) =>
      api<RiderMe>('/rider/state', { method: 'PATCH', body }),
    onSuccess: (me) => qc.setQueryData(['me'], me),
  });
}

export const useSos = () =>
  useMutation({
    mutationFn: (body: { kind: 'accident' | 'problem'; note?: string; location?: LatLng }) =>
      api<{ received: boolean; at: string; locationSent: boolean }>('/rider/sos', { method: 'POST', body }),
  });

export const sendLocation = (body: LatLng & { accuracyM?: number }) =>
  api<{ saved: boolean }>('/rider/location', { method: 'POST', body });

/**
 * Offers and current orders. Asked every 3 seconds while the rider can get offers or carries
 * an order (offers last only 30 seconds), otherwise every 20 seconds. Push alerts come in R5.
 */
export const useWork = (fast: boolean) =>
  useQuery({ queryKey: ['work'], queryFn: () => api<Work>('/rider/work'), refetchInterval: fast ? 3000 : 20_000 });

function useWorkAction(path: (id: string) => string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<Work>(path(id), { method: 'POST' }),
    onSuccess: (work) => {
      qc.setQueryData(['work'], work);
      void qc.invalidateQueries({ queryKey: ['me'] });
    },
    onError: () => void qc.invalidateQueries({ queryKey: ['work'] }),
  });
}

/** Work, asked fast while the rider is Available or carries an order. */
export function useLiveWork() {
  const me = useMe();
  const qc = useQueryClient();
  const carrying = (qc.getQueryData<Work>(['work'])?.orders.length ?? 0) > 0;
  return useWork(me.data?.state === 'available' || carrying);
}

export const useAcceptOffer = () => useWorkAction((id) => `/rider/offers/${id}/accept`);
export const useSkipOffer = () => useWorkAction((id) => `/rider/offers/${id}/skip`);

export const useAreas = () => useQuery({ queryKey: ['areas'], queryFn: () => api<Area[]>('/rider/areas'), staleTime: 10 * 60_000 });

export function useSetHeading() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (areaId: string | null) => api<RiderMe>('/rider/heading', { method: 'PATCH', body: { areaId } }),
    onSuccess: (me) => qc.setQueryData(['me'], me),
  });
}

/** The delivery steps (arrived-shop, picked-up, arrived, deliver, unreachable, undelivered, cancel). */
export type OrderAction = 'arrived-shop' | 'picked-up' | 'arrived' | 'deliver' | 'unreachable' | 'undelivered' | 'cancel';

export function useOrderAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; action: OrderAction; body?: unknown }) =>
      api<Work>(`/rider/orders/${v.id}/${v.action}`, { method: 'POST', body: v.body ?? {} }),
    onSuccess: (work) => {
      qc.setQueryData(['work'], work);
      void qc.invalidateQueries({ queryKey: ['me'] });
    },
    onError: () => void qc.invalidateQueries({ queryKey: ['work'] }),
  });
}

/** Call shop / Call student: the API logs the call and gives the number. */
export const callNumber = (id: string, to: 'shop' | 'student') =>
  api<{ phone: string }>(`/rider/orders/${id}/call`, { method: 'POST', body: { to } });

export const reportProblem = (id: string, body: { kind: string; note?: string }) =>
  api<{ received: boolean }>(`/rider/orders/${id}/problem`, { method: 'POST', body });

/** History (doc 03 R-HIS-01): 20 past orders at a time, newest first. */
export const useHistory = () =>
  useInfiniteQuery({
    queryKey: ['history'],
    queryFn: ({ pageParam }) => api<HistoryPage>(`/rider/history${pageParam ? `?before=${encodeURIComponent(pageParam)}` : ''}`),
    initialPageParam: '',
    getNextPageParam: (last) => last.nextBefore ?? undefined,
  });

/** Money tab (doc 03 R-EARN-01, R-CASH-01): today, this week, cash held. */
export const useEarnings = () =>
  useQuery({ queryKey: ['earnings'], queryFn: () => api<Earnings>('/rider/earnings'), refetchInterval: 60_000 });
