import type { AddressLabel } from '@momu/shared';

/** Small shared pieces used by several screens. */

export const Spinner = () => <div className="spinner" aria-label="Loading" />;

export const ErrorBox = ({ error }: { error: unknown }) =>
  error ? <p className="error-box">{error instanceof Error ? error.message : 'Something went wrong'}</p> : null;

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
