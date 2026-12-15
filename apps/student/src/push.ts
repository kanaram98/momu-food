import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from './api';

/**
 * Order alerts by web push (doc 01 S-NOTIF-01). Asked for after the first order, not at login
 * (S-APP-01). Needs the service worker (sw.js) and the server's public key; without either, the
 * app simply doesn't offer alerts.
 */

export const pushSupported = () =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

const DISMISS_KEY = 'momu.student.pushAsked';

/** The server's public key (null when the server has push turned off). */
export const usePushKey = () =>
  useQuery({
    queryKey: ['push-key'],
    queryFn: () => api<{ publicKey: string | null }>('/push/key'),
    enabled: pushSupported(),
    staleTime: Infinity,
  });

function keyBytes(base64: string) {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Asks the browser, then gives the server this phone's push address. */
export async function turnOnAlerts(publicKey: string) {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission;
  const reg = await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(publicKey),
    }));
  await api('/push/subscribe', { method: 'POST', body: sub.toJSON() });
  return permission;
}

/** Turns alerts off on this phone. */
export async function turnOffAlerts() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await api('/push/subscribe', { method: 'DELETE', body: { endpoint: sub.endpoint } }).catch(
    () => undefined,
  );
  await sub.unsubscribe();
}

/** Can alerts be offered here, and what has the student chosen? */
export function usePushState() {
  const key = usePushKey();
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    pushSupported() ? Notification.permission : 'unsupported',
  );
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  return {
    available: pushSupported() && !!key.data?.publicKey,
    publicKey: key.data?.publicKey ?? null,
    permission,
    setPermission,
    dismissed,
    dismiss: () => {
      setDismissed(true);
      try {
        localStorage.setItem(DISMISS_KEY, '1');
      } catch {
        /* storage blocked */
      }
    },
  };
}
