import { Link } from 'react-router';
import { formatINR, isFinished } from '@momu/shared';
import { STATUS_TEXT, statusTone, whenText } from '../components/orderStatus';
import { ErrorBox, Spinner } from '../components/ui';
import { useOrders } from '../queries';
import type { Order } from '../types';

/**
 * My orders: the ones on their way first, then past ones, newest first. Each opens the order.
 * Paging (20 at a time, S-HIS-01) and reorder (S-HIS-02) come in a later phase.
 */
export function OrdersPage() {
  const orders = useOrders();

  if (orders.isPending) return <Spinner />;
  if (orders.error) return <ErrorBox error={orders.error} />;
  const live = orders.data.filter((o) => !isFinished(o.status));
  const past = orders.data.filter((o) => isFinished(o.status));

  return (
    <section className="stack">
      <h2>Your orders</h2>
      {orders.data.length === 0 && (
        <>
          <p className="empty">No orders yet.</p>
          <Link to="/" className="btn primary">
            Find food
          </Link>
        </>
      )}
      {live.length > 0 && (
        <>
          <h3>On the way</h3>
          <div className="cards">
            {live.map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
          </div>
        </>
      )}
      {past.length > 0 && (
        <>
          <h3>Past orders</h3>
          <div className="cards">
            {past.map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function OrderCard({ order: o }: { order: Order }) {
  const count = o.items.reduce((n, i) => n + i.qty, 0);
  return (
    <Link to={`/orders/${o.id}`} className="card stack tight link-card order-card">
      <div className="row between">
        <strong>{o.shop.name}</strong>
        <span className={`status-pill ${statusTone(o.status)}`}>{o.status.replace('_', ' ')}</span>
      </div>
      <span className="small">{STATUS_TEXT[o.status]}</span>
      <span className="small muted">
        {count} {count === 1 ? 'item' : 'items'} · {formatINR(o.grandTotalPaise)} · {whenText(o.placedAt)}
      </span>
      {o.deliveryCode && <span className="small">Delivery code: {o.deliveryCode}</span>}
    </Link>
  );
}
