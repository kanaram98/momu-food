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
