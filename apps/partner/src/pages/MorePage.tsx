import { Link } from 'react-router';
import { formatINR } from '@momu/shared';
import { logout } from '../api';
import { Icon } from '../components/icons';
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
      <div className="shop-hero">
        <span className="shop-avatar big" aria-hidden>
          <Icon name="shop" size={30} />
        </span>
        <div className="grow">
          <strong className="hero-name">{s.name}</strong>
          <span className="small block">{s.addressText}</span>
          <span className="small block">You are logged in as the {s.staffRole}.</span>
        </div>
      </div>
      <div className="facts">
        <div className="stat">
          <strong>{formatINR(s.packagingPaise)}</strong>
          <span>Packaging per order</span>
        </div>
        <div className="stat">
          <strong>{s.avgPrepMin} min</strong>
          <span>Usual cooking time</span>
        </div>
        <div className="stat">
          <strong>{s.maxOpenOrders ?? 'No limit'}</strong>
          <span>Most orders at one time</span>
        </div>
      </div>
      <div className="card list">
        <Link to="/status" className="item-row link-row">
          <span className="set-icon">
            <Icon name="gauge" />
          </span>
          <span className="grow">
            <strong className="block">Shop status</strong>
            <span className="small muted">Open or closed, busy mode and order limit</span>
          </span>
          <Icon name="right" />
        </Link>
        <div className="item-row muted">
          <span className="set-icon">
            <Icon name="help" />
          </span>
          <span className="grow">
            <strong className="block">Complaints, reports and help</strong>
            <span className="small">Coming later</span>
          </span>
        </div>
      </div>
      <button className="btn danger" onClick={() => void logout()}>
        <Icon name="logout" /> Log out
      </button>
    </section>
  );
}
