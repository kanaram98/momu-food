import { Link } from 'react-router';
import { formatINR } from '@momu/shared';
import { logout } from '../api';
import { ErrorBox, Spinner } from '../components/ui';
import { useMe } from '../queries';

/** Shop-More: shop details, status settings and log out. */
export function MorePage() {
  const me = useMe();

  if (me.isPending) return <Spinner />;
  if (me.error) return <ErrorBox error={me.error} />;
  const s = me.data;

  return (
    <section className="stack">
      <h2>More</h2>
      <div className="card stack">
        <strong>{s.name}</strong>
        <span className="muted small">{s.addressText}</span>
        <span className="small">Packaging per order: {formatINR(s.packagingPaise)}</span>
        <span className="small">Usual cooking time: {s.avgPrepMin} min</span>
        <span className="small">You are logged in as the {s.staffRole}.</span>
      </div>
      <Link to="/status" className="card link-row">
        Shop status, busy mode and order limit →
      </Link>
      <div className="card link-row muted">Complaints, reports and help: coming later</div>
      <button className="btn danger" onClick={() => void logout()}>
        Log out
      </button>
    </section>
  );
}
