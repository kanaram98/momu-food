import { useEffect, useRef, useSyncExternalStore } from 'react';
import { t } from './i18n';

/**
 * New-order alerts (doc 02 P-NOTIF-01, P-ORD-01): a loud ring that repeats until someone
 * accepts or rejects, the tab title flashing, and a system notification when the app is in
 * the background. The sound is made in code (Web Audio), so there is no sound file.
 *
 * Browsers only allow sound after the person has tapped the page once. Until then the app
 * shows "Tap to turn on the order sound".
 */

let ctx: AudioContext | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

/** True once the browser lets the app play sound. */
export const soundReady = () => ctx?.state === 'running';

/** Call from a tap or click: creates the sound engine and plays one ring as a test. */
export async function unlockSound(test = false) {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== 'running') await ctx.resume();
    if (test) ring();
  } catch {
    /* no Web Audio in this browser */
  }
  changed();
}

/** The first tap anywhere also turns the sound on. */
if (typeof window !== 'undefined') {
  const first = () => void unlockSound();
  window.addEventListener('pointerdown', first, { once: true });
  window.addEventListener('keydown', first, { once: true });
}

export function useSoundReady() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    soundReady,
  );
}

/** One ring: three bright beeps, like a counter bell. About a second long. */
export function ring() {
  if (!ctx || ctx.state !== 'running') return;
  const start = ctx.currentTime + 0.02;
  [0, 0.28, 0.56].forEach((at, i) => {
    const osc = ctx!.createOscillator();
    const gain = ctx!.createGain();
    osc.type = 'square';
    osc.frequency.value = i === 1 ? 1175 : 880;
    gain.gain.setValueAtTime(0.0001, start + at);
    gain.gain.exponentialRampToValueAtTime(0.35, start + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + at + 0.24);
    osc.connect(gain).connect(ctx!.destination);
    osc.start(start + at);
    osc.stop(start + at + 0.26);
  });
}

const RING_EVERY_MS = 3_000;

/**
 * While there are new orders: ring every 3 seconds, flash the tab title and (once per order)
 * show a system notification if the app is not on screen.
 */
export function useNewOrderAlert(newOrders: { id: string; orderNo: string }[]) {
  const count = newOrders.length;
  const told = useRef(new Set<string>());

  useEffect(() => {
    if (count === 0) return;
    ring();
    const t = setInterval(ring, RING_EVERY_MS);
    return () => clearInterval(t);
  }, [count]);

  useEffect(() => {
    const base = 'Momu Partner';
    if (count === 0) {
      document.title = base;
      return;
    }
    let on = false;
    const timer = setInterval(() => {
      on = !on;
      document.title = on ? `🔔 ${count === 1 ? t('1 new order') : t('{n} new orders', { n: count })}!` : base;
    }, 1000);
    return () => {
      clearInterval(timer);
      document.title = base;
    };
  }, [count]);

  useEffect(() => {
    for (const o of newOrders) {
      if (told.current.has(o.id)) continue;
      told.current.add(o.id);
      if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        try {
          const n = new Notification(t('New order'), { body: t('{no}: open Momu Partner to accept', { no: o.orderNo }), tag: o.id, requireInteraction: true });
          n.onclick = () => {
            window.focus();
            n.close();
          };
        } catch {
          /* some phones only allow notifications from a service worker */
        }
      }
    }
  }, [newOrders]);
}

// ---------- Keep the screen on (Wake Lock) ----------

const WAKE_KEY = 'momu.partner.keepAwake';

export const wakeLockSupported = () => typeof navigator !== 'undefined' && 'wakeLock' in navigator;

let awake = (() => {
  try {
    return localStorage.getItem(WAKE_KEY) === '1';
  } catch {
    return false;
  }
})();
const awakeListeners = new Set<() => void>();

export function setKeepAwake(on: boolean) {
  awake = on;
  try {
    localStorage.setItem(WAKE_KEY, on ? '1' : '0');
  } catch {
    /* storage blocked */
  }
  awakeListeners.forEach((l) => l());
}

/** The "Keep screen on" setting, remembered on this device. */
export function useKeepAwake() {
  return useSyncExternalStore(
    (l) => {
      awakeListeners.add(l);
      return () => awakeListeners.delete(l);
    },
    () => awake,
  );
}

/** Used once in the app frame: holds the screen on while the setting is on, again after the app comes back. */
export function useWakeLock() {
  const on = useKeepAwake();
  useEffect(() => {
    if (!on || !wakeLockSupported()) return;
    let lock: WakeLockSentinel | null = null;
    const take = () => {
      if (document.visibilityState === 'visible') {
        navigator.wakeLock.request('screen').then((l) => (lock = l), () => undefined);
      }
    };
    take();
    document.addEventListener('visibilitychange', take);
    return () => {
      document.removeEventListener('visibilitychange', take);
      void lock?.release();
    };
  }, [on]);
}
