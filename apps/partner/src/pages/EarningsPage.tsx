import { Link } from 'react-router';
import { formatRupees } from '@momu/shared';
import { Icon } from '../components/icons';
import { clock, ErrorBox, Spinner } from '../components/ui';
import { useMe, useSales } from '../queries';
import type { SalesSummary } from '../types';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "2026-12-01" -> "1 Dec". */
const dateText = (d: string) =>
  new Date(`${d}T12:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** "1 said no, 2 missed", leaving out the parts that are 0. */
const missedText = (m: { rejected: number; expired: number }) =>
  [m.rejected && `${m.rejected} said no`, m.expired && `${m.expired} missed`]
    .filter(Boolean)
    .join(', ');

const ordersText = (n: number) => (n === 1 ? '1 order' : `${n} orders`);

/**
 * Shop-Earnings (doc 02 P-MONEY-01/02), the sales part. Momu's commission and payouts are
 * still being decided, so this shows what the shop sold at its own prices. Owner only.
 */
export function EarningsPage() {
  const me = useMe();
  if (me.isPending) return <Spinner />;
  if (me.error) return <ErrorBox error={me.error} />;
  return (
    <section className="stack">
      <h2>Earnings</h2>
      {me.data.staffRole === 'owner' ? (
        <Sales />
      ) : (
        <p className="banner amber">Only the owner can see earnings.</p>
      )}
    </section>
  );
}

function Sales() {
  const sales = useSales();
  if (sales.isPending) return <Spinner />;
  if (sales.error) return <ErrorBox error={sales.error} />;
  const s = sales.data;
  const missed = s.missedThisWeek.rejected + s.missedThisWeek.expired;

  return (
    <>
      <div className="settings-grid">
        <div className="stack">
          <div className="sales-hero">
            <span className="small">Sold today</span>
            <strong className="sales-big">{formatRupees(s.today.totalPaise)}</strong>
            <span className="small">
              {ordersText(s.today.orders)} · food {formatRupees(s.today.foodPaise)} · packaging{' '}
              {formatRupees(s.today.packagingPaise)}
            </span>
          </div>
          <WeekBars s={s} />
        </div>

        <div className="stack">
          <div className="facts">
            <div className="stat">
              <strong>{formatRupees(s.month.totalPaise)}</strong>
              <span>This month · {ordersText(s.month.orders)}</span>
            </div>
            <div className={missed > 0 ? 'stat warn' : 'stat'}>
              <strong>{missed}</strong>
              <span>Not taken this week{missed > 0 && ` (${missedText(s.missedThisWeek)})`}</span>
            </div>
          </div>
          <p className="banner">
            <Icon name="info" size={16} /> These are your own prices: food and packaging on orders a
            rider took. Momu’s commission and payouts will show here once they are fixed.
          </p>
          <div className="card list">
            <strong className="block list-title">Today’s orders</strong>
            {s.todayOrders.length === 0 ? (
              <p className="small muted">No order picked up yet today.</p>
            ) : (
              s.todayOrders.map((o) => (
                <Link key={o.id} to={`/orders/${o.id}`} className="item-row link-row">
                  <span className="grow">
                    <strong className="block">{o.orderNo}</strong>
                    <span className="small muted">
                      Picked up {clock(o.pickedAt)} · food {formatRupees(o.foodPaise)}
                      {o.packagingPaise > 0 && ` + packaging ${formatRupees(o.packagingPaise)}`}
                      {o.status === 'undelivered' && ' · not delivered'}
                    </span>
                  </span>
                  <strong>{formatRupees(o.foodPaise + o.packagingPaise)}</strong>
                  <Icon name="right" />
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/** Monday to Sunday; days still to come are left empty. */
function WeekBars({ s }: { s: SalesSummary }) {
  const most = Math.max(1, ...s.week.days.map((d) => d.totalPaise));
  return (
    <div className="card stack">
      <div className="row gap">
        <strong className="grow">This week</strong>
        <strong>{formatRupees(s.week.totalPaise)}</strong>
      </div>
      <div className="week-bars" role="list">
        {WEEKDAYS.map((name, i) => {
          const d = s.week.days[i];
          const isToday = d?.date === s.today.date;
          return (
            <div
              key={name}
              role="listitem"
              className={isToday ? 'week-bar today' : 'week-bar'}
              aria-label={
                d
                  ? `${name}: ${formatRupees(d.totalPaise)}, ${ordersText(d.orders)}`
                  : `${name}: not yet`
              }
            >
              <span className="bar-amount">
                {d && d.totalPaise > 0 ? formatRupees(d.totalPaise) : ''}
              </span>
              <span className="bar-track">
                <span
                  className="bar-fill"
                  style={{ height: d ? `${(d.totalPaise / most) * 100}%` : 0 }}
                />
              </span>
              <span className="bar-day">{name}</span>
            </div>
          );
        })}
      </div>
      <span className="small muted">
        {ordersText(s.week.orders)} since Monday {dateText(s.week.from)} · food{' '}
        {formatRupees(s.week.foodPaise)} · packaging {formatRupees(s.week.packagingPaise)}
      </span>
    </div>
  );
}
