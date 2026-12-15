import { Link } from 'react-router';
import { formatINR, isFinished } from '@momu/shared';
import { FoodArt } from '../components/FoodArt';
import { Icon } from '../components/icons';
import { STATUS_SHORT, STATUS_TEXT, statusTone, whenText } from '../components/orderStatus';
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
        <div className="empty big-empty">
          <span className="empty-icon">🧾</span>
          <h3>No orders yet</h3>
          <p>Your orders will show up here.</p>
          <Link to="/" className="btn primary">
            Find food
          </Link>
        </div>
      )}
      {live.length > 0 && (
        <>
          <h3 className="section-title">On the way</h3>
          <div className="cards">
            {live.map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
          </div>
        </>
      )}
      {past.length > 0 && (
        <>
          <h3 className="section-title">Past orders</h3>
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
  const tone = statusTone(o.status);
  return (
    <Link to={`/orders/${o.id}`} className={`card order-card ${tone}`}>
      <div className="row gap">
        <FoodArt name={o.shop.name} className="thumb small-thumb" />
        <div className="grow stack tight">
          <strong>{o.shop.name}</strong>
          <span className="small muted">
            {whenText(o.placedAt)} · {formatINR(o.grandTotalPaise)}
          </span>
        </div>
        <span className={`status-pill ${tone}`}>{STATUS_SHORT[o.status]}</span>
      </div>
      <div className="order-items small">
        {o.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}
      </div>
      <div className="row between order-foot">
        <span className="small">
          {tone === 'live' ? STATUS_TEXT[o.status] : `${count} ${count === 1 ? 'item' : 'items'}`}
        </span>
        {o.deliveryCode ? (
          <span className="code-chip">Code {o.deliveryCode}</span>
        ) : (
          <Icon name="right" className="muted" />
        )}
      </div>
    </Link>
  );
}
