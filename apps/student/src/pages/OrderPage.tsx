import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { formatINR, isFinished } from '@momu/shared';
import { errorText } from '../api';
import { BillCard, ConfirmDialog, money } from '../components/cart';
import { STATUS_EMOJI, STATUS_TEXT, statusTone, whenText } from '../components/orderStatus';
import { Icon } from '../components/icons';
import { ErrorBox, LABEL_TEXT, Spinner, VegDot } from '../components/ui';
import type { Order } from '../types';
import { useCancelOrder, useOrder } from '../queries';

/**
 * One order (doc 01 S-ORD-01, 02): status, the 4-digit delivery code in large type while the
 * order is on its way, items, bill and address. Free cancel before the shop accepts.
 * The full step-by-step timeline and live push come in Phase S3.
 */
export function OrderPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const justPlaced = params.get('placed') === '1';
  const order = useOrder(id);
  const cancel = useCancelOrder();
  const [asking, setAsking] = useState(false);

  if (order.isPending) return <Spinner />;
  if (order.error) return <ErrorBox error={order.error} />;
  const o = order.data;
  const live = !isFinished(o.status);
  const d = o.dropSnapshot;

  const tone = statusTone(o.status);

  return (
    <section className="stack">
      <Link to="/orders" className="page-head">
        <span className="round-btn small" aria-hidden>
          <Icon name="back" />
        </span>
        <span className="grow">
          <strong className="block">{o.shop.name}</strong>
          <span className="small muted">
            Order {o.orderNo} · {whenText(o.placedAt)}
          </span>
        </span>
      </Link>

      {justPlaced && live && (
        <p className="banner row gap">
          <Icon name="check" /> Order placed! {o.shop.name} will see it now.
        </p>
      )}

      <div className={`status-hero ${tone}`}>
        <span className="status-emoji" aria-hidden>
          {STATUS_EMOJI[o.status]}
        </span>
        <div className="grow stack tight">
          <strong className="status-big">{STATUS_TEXT[o.status]}</strong>
          {o.status === 'accepted' && o.prepMin && (
            <span className="small">The shop said about {o.prepMin} minutes to prepare.</span>
          )}
          {o.cancelReason && <span className="small">{o.cancelReason}</span>}
        </div>
      </div>

      <OrderSteps order={o} />

      {live && o.deliveryCode && (
        <div className="card code-card">
          <span className="small">Delivery code</span>
          <span className="delivery-code" aria-label={`Delivery code ${o.deliveryCode.split('').join(' ')}`}>
            {o.deliveryCode}
          </span>
          <span className="small">Share this code only when you get your food.</span>
        </div>
      )}

      <div className="card row gap info-row">
        <span className="info-icon">
          <Icon name="pin" />
        </span>
        <div className="grow stack tight">
          <strong>Delivering to {d.label ? LABEL_TEXT[d.label] : 'you'}</strong>
          <span className="small muted">
            {d.line}
            {d.landmark && ` · Near ${d.landmark}`}
          </span>
          {d.riderNote && <span className="note">Note for the rider: {d.riderNote}</span>}
        </div>
      </div>

      <div className="card list">
        <h3 className="card-title">Your items</h3>
        {o.items.map((i, n) => (
          <div key={n} className="item-row">
            <VegDot veg={i.isVeg} />
            <div className="grow">
              <div className="item-name">
                {i.qty} × {i.name}
              </div>
              <div className="small muted">{money(i.unitPaise)} each</div>
            </div>
            <span>{money(i.linePaise)}</span>
          </div>
        ))}
        {o.studentNote && <div className="note order-note">Note for the shop: {o.studentNote}</div>}
      </div>

      <BillCard
        tripMeters={o.tripMeters}
        bill={{
          food: o.itemsPaise,
          packaging: o.packagingPaise,
          foodGst: o.gstFoodPaise,
          deliveryFee: o.deliveryFeePaise,
          deliveryGst: o.deliveryGstPaise,
          platformFee: o.platformFeePaise,
          platformGst: o.platformGstPaise,
          total: o.grandTotalPaise,
        }}
      />
      <p className="small muted">
        {o.paymentMethod === 'cod'
          ? live
            ? `Cash on delivery: keep ${formatINR(o.grandTotalPaise)} ready for the rider.`
            : 'Cash on delivery.'
          : 'Paid online.'}
      </p>

      {o.status === 'placed' && (
        <>
          {cancel.error && <p className="error-box">{errorText(cancel.error)}</p>}
          <button type="button" className="btn danger" disabled={cancel.isPending} onClick={() => setAsking(true)}>
            Cancel order
          </button>
          <p className="hint">Free to cancel until the shop accepts.</p>
        </>
      )}

      {asking && (
        <ConfirmDialog
          title="Cancel this order?"
          text={`Your order from ${o.shop.name} will be cancelled. There is no fee because the shop hasn't accepted it yet.`}
          keepText="Keep order"
          goText="Cancel order"
          danger
          onKeep={() => setAsking(false)}
          onGo={() => {
            setAsking(false);
            cancel.mutate(o.id);
          }}
        />
      )}
    </section>
  );
}

/** The steps an order goes through, ticked up to where it is now (doc 01 S-ORD-01). */
const STEPS = [
  { key: 'placed', label: 'Order placed' },
  { key: 'accepted', label: 'Shop is preparing' },
  { key: 'ready', label: 'Packed and ready' },
  { key: 'picked_up', label: 'Rider on the way' },
  { key: 'delivered', label: 'Delivered' },
] as const;

const timeOnly = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }) : null;

function OrderSteps({ order: o }: { order: Order }) {
  const stopped = statusTone(o.status) === 'stopped';
  // How far it got: a stopped order shows the steps it reached, then where it stopped.
  const reached = stopped
    ? o.readyAt
      ? 2
      : o.acceptedAt
        ? 1
        : 0
    : STEPS.findIndex((s) => s.key === o.status);
  const times: (string | null)[] = [
    timeOnly(o.placedAt),
    timeOnly(o.acceptedAt),
    timeOnly(o.readyAt),
    null,
    o.status === 'delivered' ? timeOnly(o.closedAt) : null,
  ];
  const steps = stopped
    ? [...STEPS.slice(0, reached + 1), { key: o.status, label: STATUS_TEXT[o.status] }]
    : STEPS;

  return (
    <ol className="card steps">
      {steps.map((s, n) => {
        const isStop = stopped && n === steps.length - 1;
        // The step it is on now pulses; a delivered or stopped order has nothing "now".
        const state = isStop
          ? 'stop'
          : n < reached || (n === reached && (stopped || o.status === 'delivered'))
            ? 'done'
            : n === reached
              ? 'now'
              : 'todo';
        return (
          <li key={s.key} className={`step ${state}`}>
            <span className="step-dot">{state === 'done' ? <Icon name="check" size={14} /> : isStop ? <Icon name="x" size={14} /> : null}</span>
            <span className="grow">{s.label}</span>
            {!isStop && times[n] && <span className="small muted">{times[n]}</span>}
          </li>
        );
      })}
    </ol>
  );
}
