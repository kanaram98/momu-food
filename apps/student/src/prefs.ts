import { useSyncExternalStore } from 'react';

/**
 * Small settings kept on the phone (doc 01 S-BRW-02, 03): the veg-only switch and the last
 * 10 searches. Every screen using them updates together when one changes.
 */

const VEG_KEY = 'momu.student.vegOnly';
const RECENT_KEY = 'momu.student.recentSearches';
const MAX_RECENT = 10;

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

// Storage can be blocked (private mode); then settings last until the page closes.
const memory = new Map<string, string>();
function read(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}
function write(key: string, value: string | null) {
  if (value === null) memory.delete(key);
  else memory.set(key, value);
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage blocked: kept in memory */
  }
  notify();
}

// ---------- Veg only ----------

export function useVegOnly(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, () => read(VEG_KEY) === '1');
  return [on, (v) => write(VEG_KEY, v ? '1' : null)];
}

// ---------- Recent searches ----------

// The list must be the same object between reads (React compares them), so it is cached.
let recentCache: { raw: string | null; list: string[] } = { raw: null, list: [] };
function readRecent(): string[] {
  const raw = read(RECENT_KEY);
  if (raw !== recentCache.raw) {
    let list: string[] = [];
    try {
      const parsed: unknown = JSON.parse(raw ?? '[]');
      if (Array.isArray(parsed)) list = parsed.filter((x): x is string => typeof x === 'string');
    } catch {
      /* broken value: start again */
    }
    recentCache = { raw, list };
  }
  return recentCache.list;
}

export function useRecentSearches() {
  const list = useSyncExternalStore(subscribe, readRecent);
  return {
    list,
    /** Newest first, no repeats (case ignored), at most 10. */
    add(q: string) {
      const t = q.trim();
      if (!t) return;
      const next = [t, ...readRecent().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, MAX_RECENT);
      write(RECENT_KEY, JSON.stringify(next));
    },
    clear: () => write(RECENT_KEY, null),
  };
}
