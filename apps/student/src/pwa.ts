import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * The student app as an installed app (doc 01 S-APP-01, 02): the service worker, the "Install"
 * prompt (Android/computer) or the iPhone steps, and the offline notice.
 */

/** Registers sw.js in the built app (not while developing, so changes show at once). */
export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (!import.meta.env.PROD && import.meta.env.VITE_SW !== '1') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

/** On log out: forget the saved orders and profile on this phone. */
export function forgetSavedData() {
  navigator.serviceWorker?.controller?.postMessage('logged-out');
  if ('caches' in window) void caches.delete('momu-data-v1');
}

// ---------- Install ----------

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

// The browser offers install once, early: keep the offer for the banner.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    changed();
  });
}

const DISMISS_KEY = 'momu.student.installHidden';

export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as { standalone?: boolean }).standalone === true;

/** iPhone/iPad Safari: no install prompt, so show the Share › Add to Home Screen steps. */
export const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);

export function useInstall() {
  const offer = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => deferred,
  );
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const hide = () => {
    setHidden(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* storage blocked */
    }
  };
  const standalone = typeof window !== 'undefined' && isStandalone();
  return {
    show: !hidden && !standalone && (!!offer || isIos()),
    ios: !offer && isIos(),
    install: async () => {
      if (!offer) return;
      await offer.prompt();
      const { outcome } = await offer.userChoice;
      deferred = null;
      changed();
      if (outcome === 'dismissed') hide();
    },
    hide,
  };
}

// ---------- Online / offline ----------

export function useOnline() {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}
