import { useState } from 'react';
import { formatINR } from '@momu/shared';
import { Icon } from '../components/icons';
import { useEarnings, useMe } from '../queries';
import type { EarningsOrder, EarningsPeriod, ShopEarnings, ShopPayout } from '../types';

const PERIODS: { key: EarningsPeriod; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
];

const dayText = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
const timeText = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/**
 * Shop-Earnings (doc 02 P-MONEY-01 to 04), owner only. What the shop keeps from each order,
 * what Momu owes it now, its payouts, and the savings compared with a big delivery app.
 * Commission (10%) and the big-app rate (25% + GST) are still [Proposal].
 */
export function EarningsPage() {
  const me = useMe();
  const isOwner = me.data?.staffRole === 'owner';
  const [period, setPeriod] = useState<EarningsPeriod>('today');
  const q = useEarnings(period, isOwner);

  return (
    <section className="stack earnings">
      <div className="page-head">
        <h2>Earnings</h2>
        {isOwner && (
          <div className="segmented" role="tablist" aria-label="Period">
            {PERIODS.map((p) => (
              <button key={p.key} role="tab" aria-selected={period === p.key} className={period === p.key ? 'on' : ''} onClick={() => setPeriod(p.key)}>
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {me.data && !isOwner ? (
        <div className="card empty">
          <span className="empty-icon">
            <Icon name="rupee" size={30} />
          </span>
          <strong>Only the owner sees earnings</strong>
          <span>Ask the shop owner to log in to see money and payouts.</span>
        </div>
      ) : q.error ? (
        <div className="error-box">{(q.error as Error).message}</div>
      ) : !q.data ? (
        <div className="card earn-skeleton" aria-busy="true" />
      ) : (
        <Earnings data={q.data} period={period} />
      )}
    </section>
  );
}

function Earnings({ data, period }: { data: ShopEarnings; period: EarningsPeriod }) {
  const s = data.summary;
  const label = PERIODS.find((p) => p.key === period)!.label.toLowerCase();
  return (
    <>
      <div className="earn-hero">
        <span className="ticket-label">You keep {label}</span>
        <strong>{formatINR(s.netPaise)}</strong>
        <span>
          {s.orders} {s.orders === 1 ? 'order' : 'orders'} delivered · sales {formatINR(s.salesPaise)}
        </span>
      </div>

      <OwedCard owed={data.owedPaise} pending={data.payouts.find((p) => p.status === 'pending')} />

      <div className="card">
        <h3 className="earn-title">How it adds up</h3>
        <Line label="Sales (food + packaging)" value={s.salesPaise} />
        <Line label="Momu commission" value={-s.commissionPaise} />
        <Line label="GST on commission (18%)" value={-s.gstOnCommissionPaise} hint="You can claim this GST back if your shop is GST-registered" />
        {s.deliveryPayPaise > 0 && <Line label="Delivery pay (you delivered)" value={s.deliveryPayPaise} />}
        {s.refundsPaise > 0 && <Line label="Refunds for complaints" value={-s.refundsPaise} />}
        {s.cancelFeesPaise > 0 && <Line label="Cancel fees received" value={s.cancelFeesPaise} />}
        <div className="row between line total">
          <span>You keep</span>
          <span>{formatINR(s.netPaise)}</span>
        </div>
      </div>

      {s.orders > 0 && <SavingsCard savings={data.savings} />}

      <div className="card list">
        <h3 className="earn-title pad">Orders {label}</h3>
        {data.orders.length === 0 ? (
          <p className="muted earn-none">No delivered orders {label} yet.</p>
        ) : (
          data.orders.map((o) => <OrderMoney key={o.id} o={o} />)
        )}
      </div>

      <div className="card list">
        <h3 className="earn-title pad">Payouts</h3>
        {data.payouts.length === 0 ? (
          <p className="muted earn-none">No payouts yet. Momu pays you by UPI.</p>
        ) : (
          data.payouts.map((p) => <PayoutRow key={p.id} p={p} />)
        )}
      </div>
    </>
  );
}

function OwedCard({ owed, pending }: { owed: number; pending?: ShopPayout }) {
  if (pending) {
    return (
      <div className="banner earn-owed">
        <Icon name="clock" size={18} /> <b>{formatINR(pending.amountPaise)}</b> is being paid to you by UPI (orders from {dayText(pending.periodFrom)} to{' '}
        {dayText(pending.periodTo)}).
      </div>
    );
  }
  if (owed > 0) {
    return (
      <div className="banner earn-owed">
        Momu owes you <b>{formatINR(owed)}</b> now. It comes in your next payout by UPI.
      </div>
    );
  }
  if (owed < 0) {
    return (
      <div className="banner amber earn-owed">
        You owe Momu <b>{formatINR(-owed)}</b> (cash you collected on orders you delivered yourself, or refunds). It comes off your
        next payout.
      </div>
    );
  }
  return <div className="banner earn-owed">All paid up. Momu owes you nothing right now.</div>;
}

function Line({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="line">
      <div className="row between">
        <span>{label}</span>
        <span className={value < 0 ? 'earn-minus' : ''}>{value < 0 ? `− ${formatINR(-value)}` : formatINR(value)}</span>
      </div>
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

/** Doc 02 P-MONEY-04: an estimate, clearly labelled. */
function SavingsCard({ savings }: { savings: ShopEarnings['savings'] }) {
  const saved = savings.bigAppPaise - savings.momuPaise;
  if (saved <= 0) return null;
  return (
    <div className="card earn-savings">
      <span className="earn-savings-icon">
        <Icon name="up" size={20} />
      </span>
      <div className="grow">
        <strong>You saved about {formatINR(saved)}</strong>
        <p className="hint">
          You paid {formatINR(savings.momuPaise)} commission + GST on Momu. On a big delivery app (about {savings.bigAppPercent}% + GST)
          the same orders would cost about {formatINR(savings.bigAppPaise)}. Estimate only.
        </p>
      </div>
    </div>
  );
}

function OrderMoney({ o }: { o: EarningsOrder }) {
  const cut = o.commissionPaise + o.gstOnCommissionPaise;
  return (
    <div className="earn-order">
      <div className="row between">
        <b className="order-no">{o.orderNo}</b>
        <b>{formatINR(o.shopSharePaise)}</b>
      </div>
      <div className="hint">
        {timeText(o.deliveredAt)} · {formatINR(o.foodPaise + o.packagingPaise)} − {formatINR(cut)} commission ({o.commissionPercent}% + GST)
        {o.deliveryPayPaise > 0 && ` + ${formatINR(o.deliveryPayPaise)} delivery`}
        {o.refundPaise > 0 && ` − ${formatINR(o.refundPaise)} refund`}
      </div>
    </div>
  );
}

function PayoutRow({ p }: { p: ShopPayout }) {
  return (
    <div className="earn-order">
      <div className="row between">
        <span>
          {dayText(p.periodFrom)}
          {p.periodTo !== p.periodFrom && ` – ${dayText(p.periodTo)}`}
        </span>
        <b>{formatINR(p.amountPaise)}</b>
      </div>
      <div className="row between hint">
        <span>{p.status === 'paid' ? `Paid ${p.paidAt ? timeText(p.paidAt) : ''} · UPI ref ${p.utrRef}` : 'Being paid'}</span>
        <span className={`pill ${p.status === 'paid' ? 'earn-paid' : ''}`}>{p.status === 'paid' ? 'Paid' : 'Waiting'}</span>
      </div>
    </div>
  );
}
