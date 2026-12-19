import { useEffect, useState } from 'react';
import { IS_DEMO } from './api';

const CHECK_EVERY_MS = 5 * 60_000;

/**
 * True when a newer build of the shop app is live than the one running in this tab.
 * Checks /version.json every 5 minutes and when the tablet wakes up. Only in a real build:
 * not while developing and not in the demo.
 */
export function useNewVersion(): boolean {
  const [newer, setNewer] = useState(false);
  useEffect(() => {
    if (!import.meta.env.PROD || IS_DEMO) return;
    let stopped = false;
    async function check() {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}version.json`, { cache: 'no-store' });
        if (!res.ok) return;
        const { build } = (await res.json()) as { build?: string };
        if (!stopped && build && build !== __BUILD_ID__) setNewer(true);
      } catch {
        // offline: try again next time
      }
    }
    const onWake = () => document.visibilityState === 'visible' && void check();
    const timer = setInterval(() => void check(), CHECK_EVERY_MS);
    document.addEventListener('visibilitychange', onWake);
    void check();
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onWake);
    };
  }, []);
  return newer;
}
