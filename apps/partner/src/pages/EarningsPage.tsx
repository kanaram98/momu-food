import { Link } from 'react-router';
import { formatRupees, percentText } from '@momu/shared';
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
 * Shop-Earnings (doc 02 P-MONEY-01/02/04): what the shop sold, Momu's commission and GST on
 * it, the shop's share, and about how much it saves compared with other apps. Owner only.
 * Payouts and statements come with the payout ledger.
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
  const rate = percentText(s.commissionBp);

  return (
    <div className="settings-grid">
      <div className="stack">
        <div className="sales-hero">
          <span className="small">Your share today</span>
          <strong className="sales-big">{formatRupees(s.today.sharePaise)}</strong>
          <span className="small">
            {ordersText(s.today.orders)} · sold {formatRupees(s.today.totalPaise)} · Momu {rate}{' '}
            {formatRupees(s.today.commissionPaise)} + GST {formatRupees(s.today.commissionGstPaise)}
          </span>
        </div>
        <WeekBars s={s} />
        <Saved s={s} />
      </div>

      <div className="stack">
        <div className="facts">
          <div className="stat">
            <strong>{formatRupees(s.month.sharePaise)}</strong>
            <span>Your share this month · {ordersText(s.month.orders)}</span>
          </div>
          <div className={missed > 0 ? 'stat warn' : 'stat'}>
            <strong>{missed}</strong>
            <span>Not taken this week{missed > 0 && ` (${missedText(s.missedThisWeek)})`}</span>
          </div>
        </div>
        <p className="banner">
          <Icon name="info" size={16} /> Momu takes {rate} of the food price, plus 18% GST on that.
          Packaging is all yours. Payouts and statements will show here soon.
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
                  <span className="small muted block">
                    Picked up {clock(o.pickedAt)}
                    {o.status === 'undelivered' && ' · not delivered'}
                  </span>
                  <span className="small muted block">
                    Food {formatRupees(o.foodPaise)}
                    {o.packagingPaise > 0 && ` + packaging ${formatRupees(o.packagingPaise)}`} −
                    Momu {formatRupees(o.commissionPaise)} − GST{' '}
                    {formatRupees(o.commissionGstPaise)}
                  </span>
                </span>
                <strong>{formatRupees(o.sharePaise)}</strong>
                <Icon name="right" />
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/** Monday to Sunday; the bars are the shop's share, days still to come are left empty. */
function WeekBars({ s }: { s: SalesSummary }) {
  const most = Math.max(1, ...s.week.days.map((d) => d.sharePaise));
  return (
    <div className="card stack">
      <div className="row gap">
        <strong className="grow">Your share this week</strong>
        <strong>{formatRupees(s.week.sharePaise)}</strong>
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
                  ? `${name}: ${formatRupees(d.sharePaise)}, ${ordersText(d.orders)}`
                  : `${name}: not yet`
              }
            >
              <span className="bar-amount">
                {d && d.sharePaise > 0 ? formatRupees(Math.round(d.sharePaise / 100) * 100) : ''}
              </span>
              <span className="bar-track">
                <span
                  className="bar-fill"
                  style={{ height: d ? `${(d.sharePaise / most) * 100}%` : 0 }}
                />
              </span>
              <span className="bar-day">{name}</span>
            </div>
          );
        })}
      </div>
      <span className="small muted">
        {ordersText(s.week.orders)} since Monday {dateText(s.week.from)} · sold{' '}
        {formatRupees(s.week.totalPaise)} · Momu{' '}
        {formatRupees(s.week.commissionPaise + s.week.commissionGstPaise)} with GST
      </span>
    </div>
  );
}

/** Doc 02 P-MONEY-04: the lower commission, made visible. Always shown as an estimate. */
function Saved({ s }: { s: SalesSummary }) {
  const paid = s.month.commissionPaise + s.month.commissionGstPaise;
  if (s.month.orders === 0) return null;
  return (
    <div className="card saved-card">
      <span className="set-icon on">
        <Icon name="rupee" />
      </span>
      <div className="grow">
        <strong className="block">
          You kept about {formatRupees(Math.round(s.month.savedPaise / 100) * 100)} more this month
        </strong>
        <span className="small muted">
          You paid Momu {formatRupees(paid)} (with GST) on {ordersText(s.month.orders)}. On other
          delivery apps the same orders would cost about{' '}
          {formatRupees(Math.round(s.month.otherAppsCostPaise / 100) * 100)}. Estimate, at about 25%
          + GST.
        </span>
      </div>
    </div>
  );
}
