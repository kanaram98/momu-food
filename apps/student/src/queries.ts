import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { Address, Me } from './types';

/** All API reads and writes of the student app, in one place. */

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api<Me>('/auth/me') });

/** Saved addresses, the default one first. */
export const useAddresses = () => useQuery({ queryKey: ['addresses'], queryFn: () => api<Address[]>('/addresses') });

/** The address in use: the default one (choosing another on Home comes in Phase S1). */
export const useAddressInUse = () => {
  const q = useAddresses();
  return { ...q, data: q.data?.find((a) => a.isDefault) ?? q.data?.[0] ?? null };
};

