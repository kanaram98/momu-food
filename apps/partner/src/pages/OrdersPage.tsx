import { useState } from 'react';
import { Link } from 'react-router';
import { formatINR } from '@momu/shared';
import { ErrorBox, STATUS_TEXT, Spinner, clock, day, timeLeft, useNow } from '../components/ui';
import { useOrders } from '../queries';
import type { ShopOrder } from '../types';

/** Shop-Home: orders to work on (oldest first), or past orders. */
export function OrdersPage() {
  const [view, setView] = useState<'active' | 'history'>('active');
  const orders = useOrders(view);
  const now = useNow();

  return (
    <section>
      <div className="page-head">
        <h2>Orders</h2>
        <div className="segmented">
          <button className={view === 'active' ? 'on' : ''} onClick={() => setView('active')}>
            Now
          </button>
          <button className={view === 'history' ? 'on' : ''} onClick={() => setView('history')}>
            History
          </button>
        </div>
      </div>

      {orders.isPending && <Spinner />}
      <ErrorBox error={orders.error} />
      {orders.data?.length === 0 && (
        <p className="empty">
          {view === 'active' ? 'No orders right now. New orders appear here by themselves.' : 'No past orders yet.'}
        </p>
      )}

      <div className="cards">
        {orders.data?.map((o) => <OrderCard key={o.id} o={o} now={now} />)}
      </div>
    </section>
  );
}

function OrderCard({ o, now }: { o: ShopOrder; now: number }) {
  const count = o.items.reduce((n, i) => n + i.qty, 0);
  return (
    <Link to={`/orders/${o.id}`} className={`card order-card status-${o.status}`}>
      <div className="row between">
        <strong>{o.orderNo}</strong>
        <span className={`pill status-${o.status}`}>{STATUS_TEXT[o.status]}</span>
      </div>
      <p className="muted small">
        For {o.studentFirstName} · {count} item{count === 1 ? '' : 's'} · {formatINR(o.itemsPaise + o.packagingPaise)}
      </p>
      <p className="small">{o.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}</p>
      <div className="row between small">
        <span className="muted">
          {day(o.placedAt)} {clock(o.placedAt)}
        </span>
        {o.answerBy && <span className="urgent">Answer in {timeLeft(o.answerBy, now)}</span>}
        {o.status === 'accepted' && o.readyBy && <span>Ready by {clock(o.readyBy)}</span>}
        {o.cancelReason && <span className="muted">{o.cancelReason}</span>}
      </div>
    </Link>
  );
}
