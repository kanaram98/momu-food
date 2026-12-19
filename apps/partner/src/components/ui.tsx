import { useEffect, useState } from 'react';
import { dateLocale, t } from '../i18n';

/** Small shared pieces used by several screens. */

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

/** Green or brown dot, like on Indian food packets. */
export const VegDot = ({ veg }: { veg: boolean }) => (
  <span className={veg ? 'veg-dot veg' : 'veg-dot nonveg'} title={veg ? 'Veg' : 'Non-veg'} />
);

export const Spinner = () => <div className="spinner" aria-label="Loading" />;

export const ErrorBox = ({ error }: { error: unknown }) =>
  error ? <p className="error-box">{error instanceof Error ? error.message : 'Something went wrong'}</p> : null;

/** Current time, updated every second (for countdowns). */
export function useNow(everyMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

export const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

export const day = (iso: string) =>
  new Date(iso).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' });

/** "2:05" style minutes:seconds left; 0:00 when passed. */
export function timeLeft(untilIso: string, now: number) {
  const s = Math.max(0, Math.floor((new Date(untilIso).getTime() - now) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The order status as the shop reads it, in the chosen language. */
export const statusText = (status: string) => t(STATUS_TEXT[status] ?? status);

export const STATUS_TEXT: Record<string, string> = {
  placed: 'New',
  accepted: 'Preparing',
  ready: 'Ready',
  picked_up: 'Picked up',
  delivered: 'Delivered',
  undelivered: 'Not delivered',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  expired: 'Missed',
};
