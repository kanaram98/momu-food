import { useEffect, useState } from 'react';
import type { AddressLabel } from '@momu/shared';

/** Small shared pieces used by several screens. */

/** A "?back=" screen to return to: only paths inside this app, never another website. */
export const backPath = (value: string | null, fallback: string) =>
  value && value.startsWith('/') && !value.startsWith('//') ? value : fallback;

export const Spinner = () => <div className="spinner" aria-label="Loading" />;

export const ErrorBox = ({ error }: { error: unknown }) =>
  error ? (
    <p className="error-box">{error instanceof Error ? error.message : 'Something went wrong'}</p>
  ) : null;

export const LABEL_TEXT: Record<AddressLabel, string> = {
  hostel: 'Hostel',
  pg: 'PG',
  home: 'Home',
  other: 'Other',
};

/** Green or brown dot, like on Indian food packets. */
export const VegDot = ({ veg }: { veg: boolean }) => (
  <span className={veg ? 'veg-dot veg' : 'veg-dot nonveg'} title={veg ? 'Veg' : 'Non-veg'} />
);

/** On/off switch (same as the partner app's). */
export function Switch({
  on,
  onChange,
  label,
  disabled,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      className={on ? 'switch on' : 'switch'}
      onClick={() => onChange(!on)}
    >
      <span className="knob" />
    </button>
  );
}

/** Current time, updated every second (for countdowns). */
export function useNow(everyMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

/** "2:05" style minutes:seconds left; 0:00 when passed. */
export function timeLeft(untilIso: string, now: number) {
  const s = Math.max(0, Math.floor((new Date(untilIso).getTime() - now) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
