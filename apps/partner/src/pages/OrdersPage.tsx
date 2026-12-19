import { useState } from 'react';
import { Link, Outlet, useParams } from 'react-router';
import { formatINR } from '@momu/shared';
import { Icon } from '../components/icons';
import { ErrorBox, Spinner, clock, day, statusText, timeLeft, useNow } from '../components/ui';
import { t } from '../i18n';
import { useOrders } from '../queries';
import type { HistoryFilter, ShopOrder } from '../types';
import { useSetupProgress } from './SetupPage';

/** The order of the groups on the "Now" list, with their headings. */
const GROUPS = [
  { status: 'placed', title: 'New: answer now', icon: 'bell' }, // titles go through t() when drawn
  { status: 'accepted', title: 'Preparing', icon: 'fire' },
  { status: 'ready', title: 'Ready for the rider', icon: 'bike' },
  { status: 'picked_up', title: 'Picked up (last hour)', icon: 'check' },
] as const;

/** Late: still cooking after the promised time, or packed and waiting for a rider for 10+ minutes. */
export function isLate(o: ShopOrder, now: number) {
  if (o.status === 'accepted' && o.readyBy) return new Date(o.readyBy).getTime() < now;
  if (o.status === 'ready' && o.readyAt) return now - new Date(o.readyAt).getTime() > 10 * 60_000;
  return false;
}

/** Today in India as YYYY-MM-DD. */
const todayIndia = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

/**
 * Shop-Home: orders to work on (oldest first, grouped New / Preparing / Ready), or past orders.
 * On a tablet or computer the chosen order opens on the right; on a phone it opens full screen.
 */
export function OrdersPage() {
  const { id } = useParams();
  const [view, setView] = useState<'active' | 'history'>('active');
  const [filter, setFilter] = useState<HistoryFilter>({});
  const orders = useOrders(view, filter);
  const now = useNow();
  const setup = useSetupProgress();
  const list = orders.data ?? [];
  const count = (s: string) => list.filter((o) => o.status === s).length;
  const filtered = !!(filter.q || filter.from || filter.to);

  return (
    <section className={id ? 'orders-split has-detail' : 'orders-split'}>
      <div className="orders-list">
        <div className="page-head">
          <h2>{t('Orders')}</h2>
          <div className="segmented">
            <button className={view === 'active' ? 'on' : ''} onClick={() => setView('active')}>
              {t('Now')}
            </button>
            <button className={view === 'history' ? 'on' : ''} onClick={() => setView('history')}>
              {t('History')}
            </button>
          </div>
        </div>

        {view === 'active' && setup.done < setup.total && (
          <Link to="/setup" className="banner amber row gap setup-nudge">
            <Icon name="bell" />
            <span className="grow">
              <b>{t('Set up this device')}</b>{' '}
              {t('so you never miss an order ({done} of {total} done)', { done: setup.done, total: setup.total })}
            </span>
            <Icon name="right" />
          </Link>
        )}

        {view === 'history' && <HistorySearch filter={filter} onChange={setFilter} />}

        {view === 'active' && orders.data && (
          <div className="tally">
            {GROUPS.slice(0, 3).map((g) => (
              <div key={g.status} className={`tally-box ${g.status}`}>
                <strong>{count(g.status)}</strong>
                <span>{statusText(g.status)}</span>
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
            <strong>
              {t(view === 'active' ? 'No orders right now' : filtered ? 'No orders match' : 'No past orders yet')}
            </strong>
            {view === 'active' && <span>{t('New orders appear here by themselves.')}</span>}
          </div>
        )}

        {view === 'active' ? (
          GROUPS.map((g) => {
            const group = list.filter((o) => o.status === g.status);
            if (group.length === 0) return null;
            return (
              <div key={g.status} className="order-group">
                <h3 className={`group-title ${g.status}`}>
                  <Icon name={g.icon} size={18} /> {t(g.title)} <span className="group-count">{group.length}</span>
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

/** History: search by order number and choose dates (doc 02 P-ORD-11). */
function HistorySearch({ filter, onChange }: { filter: HistoryFilter; onChange: (f: HistoryFilter) => void }) {
  const [q, setQ] = useState(filter.q ?? '');
  const today = todayIndia();
  const daysAgo = (n: number) => new Date(Date.now() + 330 * 60_000 - n * 86_400_000).toISOString().slice(0, 10);
  const quick = [
    { label: t('Today'), from: today, to: today },
    { label: t('Yesterday'), from: daysAgo(1), to: daysAgo(1) },
    { label: t('Last 7 days'), from: daysAgo(6), to: today },
  ];
  return (
    <div className="history-search card">
      <form
        className="find"
        onSubmit={(e) => {
          e.preventDefault();
          onChange({ ...filter, q: q.trim() || undefined });
        }}
      >
        <Icon name="search" size={18} />
        <input
          type="search"
          placeholder={t('Order number, e.g. 004')}
          aria-label={t('Search by order number')}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            if (!e.target.value) onChange({ ...filter, q: undefined });
          }}
        />
      </form>
      <div className="pills">
        {quick.map((d) => (
          <button
            key={d.label}
            className={filter.from === d.from && filter.to === d.to ? 'chip on' : 'chip'}
            onClick={() => onChange({ ...filter, from: d.from, to: d.to })}
          >
            {d.label}
          </button>
        ))}
        <label className="chip date-chip">
          {t('From')} <input type="date" max={today} value={filter.from ?? ''} onChange={(e) => onChange({ ...filter, from: e.target.value || undefined })} />
        </label>
        <label className="chip date-chip">
          {t('To')} <input type="date" max={today} value={filter.to ?? ''} onChange={(e) => onChange({ ...filter, to: e.target.value || undefined })} />
        </label>
        {(filter.q || filter.from || filter.to) && (
          <button
            className="chip clear"
            onClick={() => {
              setQ('');
              onChange({});
            }}
          >
            <Icon name="x" size={14} /> {t('Clear')}
          </button>
        )}
      </div>
    </div>
  );
}

/** Right side when no order is open (tablet and computer only). */
export function NoOrderChosen() {
  return (
    <div className="pane-empty">
      <span className="empty-icon">
        <Icon name="orders" size={34} />
      </span>
      <strong>{t('Choose an order')}</strong>
      <span>{t('Its items, cooking note and buttons open here.')}</span>
    </div>
  );
}

/** "Just now", "5 min ago", "1 h 20 min ago" */
function ago(iso: string, now: number) {
  const m = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (m < 1) return t('Just now');
  if (m < 60) return t('{m} min ago', { m });
  return t('{h} h {m} min ago', { h: Math.floor(m / 60), m: m % 60 });
}

function OrderCard({ o, now, chosen }: { o: ShopOrder; now: number; chosen: boolean }) {
  const lines = o.items.filter((i) => !i.removedAt);
  const count = lines.reduce((n, i) => n + i.qty, 0);
  const live = ['placed', 'accepted', 'ready'].includes(o.status);
  const late = isLate(o, now);
  return (
    <Link
      to={`/orders/${o.id}`}
      className={`order-card status-${o.status}${late ? ' late' : ''}${chosen ? ' chosen' : ''}`}
      aria-current={chosen ? 'true' : undefined}
    >
      <div className="row between">
        <span className="order-no">{o.orderNo}</span>
        {o.answerBy ? (
          <span className="countdown">
            <Icon name="clock" size={14} /> {timeLeft(o.answerBy, now)}
          </span>
        ) : (
          <span className={`pill status-${o.status}`}>{statusText(o.status)}</span>
        )}
      </div>
      <div className="order-items">
        {lines.map((i) => (
          <span key={i.id} className={i.removeAsked ? 'struck' : undefined}>
            <b>{i.qty} ×</b> {i.name}
            {i.options.length > 0 && <span className="muted"> ({i.options.map((x) => x.name).join(', ')})</span>}
          </span>
        ))}
      </div>
      <div className="row between small muted">
        <span>
          {o.studentFirstName} · {t(count === 1 ? '1 item' : '{n} items', { n: count })} · {formatINR(o.itemsPaise + o.packagingPaise)}
        </span>
        <span>{live ? ago(o.placedAt, now) : `${day(o.placedAt)} ${clock(o.placedAt)}`}</span>
      </div>
      {late && (
        <span className="small late-flag">
          <Icon name="clock" size={14} /> {t(o.status === 'accepted' ? 'Late: past the ready time' : 'Waiting for a rider for 10+ min')}
        </span>
      )}
      {o.status === 'accepted' && o.readyBy && !late && (
        <span className="small ready-by">
          <Icon name="fire" size={14} /> {t('Ready by {time}', { time: clock(o.readyBy) })}
          {o.extraPrepMin > 0 && t(' (+{n} min)', { n: o.extraPrepMin })}
        </span>
      )}
      {o.changeAskedAt && (
        <span className="small note-flag">
          <Icon name="clock" size={14} /> {t('Waiting for the student to OK the change')}
        </span>
      )}
      {o.rider && live && (
        <span className="small rider-flag">
          <Icon name="bike" size={14} /> {o.rider.name} ({o.rider.code}) ·{' '}
          {o.rider.atShop
            ? t('at the shop')
            : o.rider.etaMin
              ? t('{n} min away', { n: o.rider.etaMin })
              : t('on the way')}
        </span>
      )}
      {o.studentNote && live && (
        <span className="small note-flag">
          <Icon name="note" size={14} /> {t('Has a cooking note')}
        </span>
      )}
      {o.cancelReason && <span className="small muted">{t(o.cancelReason)}</span>}
    </Link>
  );
}
