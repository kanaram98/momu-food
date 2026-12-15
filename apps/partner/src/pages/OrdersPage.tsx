import { useState } from 'react';
import { Link, Outlet, useParams } from 'react-router';
import { formatINR } from '@momu/shared';
import { Icon } from '../components/icons';
import { ErrorBox, STATUS_TEXT, Spinner, clock, day, timeLeft, useNow } from '../components/ui';
import { useOrders } from '../queries';
import type { ShopOrder } from '../types';

/** The order of the groups on the "Now" list, with their headings. */
const GROUPS = [
  { status: 'placed', title: 'New: answer now', icon: 'bell' },
  { status: 'accepted', title: 'Preparing', icon: 'fire' },
  { status: 'ready', title: 'Ready for the rider', icon: 'bike' },
] as const;

/**
 * Shop-Home: orders to work on (oldest first, grouped New / Preparing / Ready), or past orders.
 * On a tablet or computer the chosen order opens on the right; on a phone it opens full screen.
 */
export function OrdersPage() {
  const { id } = useParams();
  const [view, setView] = useState<'active' | 'history'>('active');
  const orders = useOrders(view);
  const now = useNow();
  const list = orders.data ?? [];
  const count = (s: string) => list.filter((o) => o.status === s).length;

  return (
    <section className={id ? 'orders-split has-detail' : 'orders-split'}>
      <div className="orders-list">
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

        {view === 'active' && orders.data && (
          <div className="tally">
            {GROUPS.map((g) => (
              <div key={g.status} className={`tally-box ${g.status}`}>
                <strong>{count(g.status)}</strong>
                <span>{STATUS_TEXT[g.status]}</span>
              </div>
            ))}
          </div>
        )}

        {orders.isPending && <Spinner />}
        <ErrorBox error={orders.error} />
        {orders.data?.length === 0 && (
          <div className="empty">
            <span className="empty-icon">
              <Icon name={view === 'active' ? 'bell' : 'orders'} size={30} />
            </span>
            <strong>{view === 'active' ? 'No orders right now' : 'No past orders yet'}</strong>
            {view === 'active' && <span>New orders appear here by themselves.</span>}
          </div>
        )}

        {view === 'active' ? (
          GROUPS.map((g) => {
            const group = list.filter((o) => o.status === g.status);
            if (group.length === 0) return null;
            return (
              <div key={g.status} className="order-group">
                <h3 className={`group-title ${g.status}`}>
                  <Icon name={g.icon} size={18} /> {g.title} <span className="group-count">{group.length}</span>
                </h3>
                {group.map((o) => (
                  <OrderCard key={o.id} o={o} now={now} chosen={o.id === id} />
                ))}
              </div>
            );
          })
        ) : (
          <div className="order-group">
            {list.map((o) => (
              <OrderCard key={o.id} o={o} now={now} chosen={o.id === id} />
            ))}
          </div>
        )}
      </div>

      <div className="order-pane">
        <Outlet />
      </div>
    </section>
  );
}

/** Right side when no order is open (tablet and computer only). */
export function NoOrderChosen() {
  return (
    <div className="pane-empty">
      <span className="empty-icon">
        <Icon name="orders" size={34} />
      </span>
      <strong>Choose an order</strong>
      <span>Its items, cooking note and buttons open here.</span>
    </div>
  );
}

/** "Just now", "5 min ago", "1 h 20 min ago" */
function ago(iso: string, now: number) {
  const m = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  return `${Math.floor(m / 60)} h ${m % 60} min ago`;
}

function OrderCard({ o, now, chosen }: { o: ShopOrder; now: number; chosen: boolean }) {
  const count = o.items.reduce((n, i) => n + i.qty, 0);
  const live = ['placed', 'accepted', 'ready'].includes(o.status);
  return (
    <Link
      to={`/orders/${o.id}`}
      className={`order-card status-${o.status}${chosen ? ' chosen' : ''}`}
      aria-current={chosen ? 'true' : undefined}
    >
      <div className="row between">
        <span className="order-no">{o.orderNo}</span>
        {o.answerBy ? (
          <span className="countdown">
            <Icon name="clock" size={14} /> {timeLeft(o.answerBy, now)}
          </span>
        ) : (
          <span className={`pill status-${o.status}`}>{STATUS_TEXT[o.status]}</span>
        )}
      </div>
      <div className="order-items">
        {o.items.map((i) => (
          <span key={i.name}>
            <b>{i.qty} ×</b> {i.name}
          </span>
        ))}
      </div>
      <div className="row between small muted">
        <span>
          {o.studentFirstName} · {count} item{count === 1 ? '' : 's'} · {formatINR(o.itemsPaise + o.packagingPaise)}
        </span>
        <span>{live ? ago(o.placedAt, now) : `${day(o.placedAt)} ${clock(o.placedAt)}`}</span>
      </div>
      {o.status === 'accepted' && o.readyBy && (
        <span className="small ready-by">
          <Icon name="fire" size={14} /> Ready by {clock(o.readyBy)}
        </span>
      )}
      {o.studentNote && live && (
        <span className="small note-flag">
          <Icon name="note" size={14} /> Has a cooking note
        </span>
      )}
      {o.cancelReason && <span className="small muted">{o.cancelReason}</span>}
    </Link>
  );
}
