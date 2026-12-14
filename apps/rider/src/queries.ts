import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LatLng, RiderState } from '@momu/shared';
import { api } from './api';
import type { RiderMe } from './types';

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
