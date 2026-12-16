import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import {
  COMPLAINT_TYPES,
  formatINR,
  isFinished,
  ORDER_RULES,
  STUDENT_CANCEL_REASONS,
  type StudentCancelReason,
} from '@momu/shared';
import { errorText } from '../api';
import { BillCard, ConfirmDialog, money } from '../components/cart';
import { ComplaintSheet } from '../components/ComplaintSheet';
import { PushPrompt } from '../components/PushPrompt';
import { ReorderButton } from '../components/ReorderButton';
import { STATUS_EMOJI, STATUS_TEXT, statusTone, whenText } from '../components/orderStatus';
import { Icon } from '../components/icons';
import { LiveRider } from '../components/LiveRider';
import { ErrorBox, LABEL_TEXT, Spinner, VegDot, timeLeft, useNow } from '../components/ui';
import type { Order, OrderComplaint } from '../types';
import { logRiderCall, useAnswerChange, useCancelOrder, useComplaintPhoto, useOrder } from '../queries';

/**
 * One order (doc 01 S-ORD-01..05): status and steps, the 4-digit delivery code while it is on
 * its way, the rider with a call button, "Running late", "Your rider is here", the shop's
 * out-of-stock question, cancel (free before the shop accepts, with a reason and a fee after),
 * receipt and "Order again". After delivery: a complaint within 30 minutes (S-HELP-01), and
 * Momu credit for a late delivery (S-ORD-06). Not reachable: why, and what it costs (S-ORD-07).
 */
export function OrderPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const justPlaced = params.get('placed') === '1';
  const order = useOrder(id);
  const cancel = useCancelOrder();
  const answer = useAnswerChange();
  const now = useNow();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState<StudentCancelReason | null>(null);
  const [complaining, setComplaining] = useState(false);

  if (order.isPending) return <Spinner />;
  if (order.error) return <ErrorBox error={order.error} />;
  const o = order.data;
  const live = !isFinished(o.status);
  const d = o.dropSnapshot;

  const tone = statusTone(o.status);
  const asked = o.items.filter((i) => i.removeAsked && !i.removedAt);
  const kept = o.items.filter((i) => !i.removedAt);
  const riderHere = o.status === 'picked_up' && !!o.arrivedAt;
  const canCancel = o.cancelFeePaise !== null && !o.changeAskedAt;
  const paidFee = o.status === 'cancelled' && o.cancelledBy === 'student' && !!o.acceptedAt;
  const notCharged = ['cancelled', 'rejected', 'expired', 'undelivered'].includes(o.status);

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

      {o.status === 'undelivered' && (
        <div className="card row gap info-row">
          <span className="info-icon warn">
            <Icon name="alert" />
          </span>
          <span className="small">
            The rider waited 10 minutes at your pin and called you, but couldn’t reach you.
            {o.paymentMethod === 'cod'
              ? ` As this was a cash order, a ${money(ORDER_RULES.refusalFee)} fee is added to your next order and cash on delivery is turned off. Contact Momu if this is a mistake.`
              : ' Online-paid orders aren’t refunded when the rider can’t reach you.'}
          </span>
        </div>
      )}

      {/* Complaint refunds show in the complaint card below. */}
      {o.credits
        .filter((c) => c.kind !== 'refund')
        .map((c) => (
          <p key={c.createdAt + c.kind} className="banner credit-note">
            <Icon name="wallet" />
            <span>
              <b>
                {money(c.amountPaise)} Momu credit {c.kind === 'given_back' ? 'given back' : 'added'}.
              </b>{' '}
              {c.note}.
            </span>
          </p>
        ))}

      {riderHere && (
        <div className="here-card" role="status">
          <span className="here-emoji" aria-hidden>
            🛵
          </span>
          <div className="grow stack tight">
            <strong>Your rider is here!</strong>
            <span className="small">
              Go to your pin and tell {o.rider?.name ?? 'the rider'} the delivery code below.
            </span>
          </div>
        </div>
      )}

      {o.late && live && !riderHere && (
        <p className="banner amber row gap">
          <Icon name="clock" />
          <span>
            <b>Running late.</b> Sorry!{' '}
            {o.promisedAt && <>It should have reached you by {timeOnly(o.promisedAt)}. </>}
            {o.extraPrepMin > 0
              ? 'The shop needed a little more time.'
              : 'It is on its way as fast as we can.'}
          </span>
        </p>
      )}
      {!o.late && live && o.extraPrepMin > 0 && o.status === 'accepted' && (
        <p className="banner amber row gap">
          <Icon name="clock" /> The shop needs {o.extraPrepMin} more minutes for your food.
        </p>
      )}

      {o.changeAskedAt && o.status === 'accepted' && (
        <div className="card change-card stack">
          <div className="row gap">
            <span className="info-icon warn">
              <Icon name="alert" />
            </span>
            <div className="grow stack tight">
              <strong>{asked.length === 1 ? 'An item ran out' : 'Some items ran out'}</strong>
              <span className="small muted">
                {o.shop.name} can’t make: <b>{asked.map((i) => i.name).join(', ')}</b>. Get the
                rest, or cancel with no fee.
              </span>
            </div>
          </div>
          {o.changeAnswerBy && (
            <p className="small out-text">
              Answer in <b>{timeLeft(o.changeAnswerBy, now)}</b>, or the order is cancelled.
            </p>
          )}
          <div className="row gap">
            <button
              type="button"
              className="btn danger grow"
              disabled={answer.isPending}
              onClick={() => answer.mutate({ id: o.id, approve: false })}
            >
              Cancel order
            </button>
            <button
              type="button"
              className="btn primary grow"
              disabled={answer.isPending}
              onClick={() => answer.mutate({ id: o.id, approve: true })}
            >
              OK, get the rest
            </button>
          </div>
          {answer.error && <p className="error-box">{errorText(answer.error)}</p>}
        </div>
      )}

      {live && <LiveRider order={o} now={now} />}

      <OrderSteps order={o} />

      {o.rider && live && (
        <div className="card row gap rider-card">
          <span className="rider-face" aria-hidden>
            {o.rider.name.charAt(0)}
          </span>
          <div className="grow stack tight">
            <strong>{o.rider.name}</strong>
            <span className="small muted">
              {o.status === 'picked_up'
                ? riderHere
                  ? 'At your pin'
                  : 'Bringing your food'
                : 'Your rider, going to the shop'}
            </span>
          </div>
          <a
            className="btn small call-btn"
            href={`tel:${o.rider.phone}`}
            onClick={() => void logRiderCall(o.id)}
          >
            <Icon name="phone" size={18} /> Call
          </a>
        </div>
      )}

      {(justPlaced || live) && <PushPrompt />}

      {live && o.deliveryCode && (
        <div className={riderHere ? 'card code-card pulse' : 'card code-card'}>
          <span className="small">Delivery code</span>
          <span
            className="delivery-code"
            aria-label={`Delivery code ${o.deliveryCode.split('').join(' ')}`}
          >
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
        {o.items.map((i) => (
          <div key={i.id} className={i.removedAt ? 'item-row out' : 'item-row'}>
            <VegDot veg={i.isVeg} />
            <div className="grow">
              <div className="item-name">
                {i.qty} × {i.name}
              </div>
              {i.options.length > 0 && (
                <div className="small line-opts">{i.options.map((x) => x.name).join(' · ')}</div>
              )}
              <div className="small muted">
                {i.removedAt
                  ? 'Removed: out of stock (not charged)'
                  : i.removeAsked
                    ? 'Out of stock: waiting for your answer'
                    : `${money(i.unitPaise)} each`}
              </div>
            </div>
            <span className={i.removedAt ? 'struck' : undefined}>{money(i.linePaise)}</span>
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
        extras={{ dues: o.duesPaise, creditUsed: o.creditUsedPaise }}
        totalLabel={notCharged ? 'Total (not charged)' : o.status === 'delivered' ? 'Paid' : 'To pay'}
      />
      <p className="small muted">
        {o.paymentMethod === 'cod'
          ? live
            ? `Cash on delivery: keep ${formatINR(o.grandTotalPaise)} ready for the rider.`
            : 'Cash on delivery.'
          : 'Paid online.'}
      </p>

      {paidFee && (
        <p className="small muted">
          A cancel fee was added to your account. It is paid with your next order.
        </p>
      )}

      <div className="row gap order-actions">
        {!live && kept.length > 0 && <ReorderButton order={o} className="btn primary grow" />}
        <Link to={`/orders/${o.id}/receipt`} className="btn grow">
          <Icon name="receipt" size={18} /> Receipt
        </Link>
      </div>

      {o.complaint && <ComplaintCard complaint={o.complaint} order={o} />}
      {o.canComplain && o.complaintOpenUntil && (
        <button type="button" className="btn" onClick={() => setComplaining(true)}>
          <Icon name="help" size={18} /> Problem with this order?
          <span className="small muted">· {timeLeft(o.complaintOpenUntil, now)} left</span>
        </button>
      )}
      {complaining && <ComplaintSheet order={o} onClose={() => setComplaining(false)} />}

      {canCancel && (
        <>
          {cancel.error && <p className="error-box">{errorText(cancel.error)}</p>}
          <button
            type="button"
            className="btn danger"
            disabled={cancel.isPending}
            onClick={() => setAsking(true)}
          >
            Cancel order
          </button>
          <p className="hint">
            {o.cancelFeePaise === 0
              ? 'Free to cancel until the shop accepts.'
              : `The shop is already cooking: cancelling now costs ${money(o.cancelFeePaise!)}.`}
          </p>
        </>
      )}

      {asking && o.cancelFeePaise !== null && o.cancelFeePaise > 0 && (
        <div className="overlay" role="presentation" onClick={() => setAsking(false)}>
          <div
            className="dialog stack"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="cancel-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="cancel-title">Cancel this order?</h3>
            <p className="banner amber">
              {o.shop.name} has started cooking. Cancelling now costs{' '}
              <b>{money(o.cancelFeePaise)}</b>, added to your next order.
            </p>
            <p className="label">Why are you cancelling?</p>
            <div className="stack tight">
              {(Object.keys(STUDENT_CANCEL_REASONS) as StudentCancelReason[]).map((r) => (
                <label key={r} className={reason === r ? 'radio on' : 'radio'}>
                  <input
                    type="radio"
                    name="reason"
                    checked={reason === r}
                    onChange={() => setReason(r)}
                  />
                  {STUDENT_CANCEL_REASONS[r]}
                </label>
              ))}
            </div>
            <div className="row gap end">
              <button type="button" className="btn" onClick={() => setAsking(false)} autoFocus>
                Keep order
              </button>
              <button
                type="button"
                className="btn danger"
                disabled={!reason || cancel.isPending}
                onClick={() => {
                  setAsking(false);
                  cancel.mutate({ id: o.id, reason: reason! });
                }}
              >
                Cancel and pay {money(o.cancelFeePaise)}
              </button>
            </div>
          </div>
        </div>
      )}

      {asking && o.cancelFeePaise === 0 && (
        <ConfirmDialog
          title="Cancel this order?"
          text={`Your order from ${o.shop.name} will be cancelled. There is no fee because the shop hasn't accepted it yet.`}
          keepText="Keep order"
          goText="Cancel order"
          danger
          onKeep={() => setAsking(false)}
          onGo={() => {
            setAsking(false);
            cancel.mutate({ id: o.id });
          }}
        />
      )}
    </section>
  );
}

const COMPLAINT_STATUS: Record<OrderComplaint['status'], string> = {
  open: 'Momu is checking it. We’ll send you an alert when it’s decided.',
  auto_approved: 'Approved.',
  approved: 'Approved.',
  auto_rejected: 'Not approved.',
  rejected: 'Not approved.',
  withdrawn: 'You withdrew this complaint.',
};

/** The complaint on this order and Momu's decision (S-HELP-01). */
function ComplaintCard({ complaint: c, order: o }: { complaint: OrderComplaint; order: Order }) {
  const photo = useComplaintPhoto(c.hasPhoto ? c.id : null);
  const approved = c.status === 'approved' || c.status === 'auto_approved';
  const items = o.items.filter((i) => c.itemIds.includes(i.id)).map((i) => i.name);
  return (
    <div className="card stack complaint-card">
      <div className="row gap">
        <span className={approved ? 'info-icon ok' : c.status === 'open' ? 'info-icon' : 'info-icon warn'}>
          <Icon name={approved ? 'check' : c.status === 'open' ? 'clock' : 'alert'} />
        </span>
        <div className="grow stack tight">
          <strong>
            Your complaint: {COMPLAINT_TYPES[c.type]}
            {items.length > 0 && ` (${items.join(', ')})`}
          </strong>
          <span className="small muted">{COMPLAINT_STATUS[c.status]}</span>
        </div>
      </div>
      {approved && c.refundPaise > 0 && (
        <p className="banner">
          {c.refundTo === 'credit'
            ? `${money(c.refundPaise)} is added to your Momu credit.`
            : `${money(c.refundPaise)} is on its way to your bank (3–7 days).`}
        </p>
      )}
      {c.decisionNote && c.status !== 'open' && <p className="small">Momu: {c.decisionNote}</p>}
      {(c.text || photo.data) && (
        <div className="row gap">
          {photo.data && <img className="complaint-photo" src={photo.data} alt="Your photo" />}
          {c.text && <p className="small muted grow">“{c.text}”</p>}
        </div>
      )}
    </div>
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
  iso
    ? new Date(iso).toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
    : null;

function OrderSteps({ order: o }: { order: Order }) {
  const stopped = statusTone(o.status) === 'stopped';
  // How far it got: a stopped order shows the steps it reached, then where it stopped.
  const reached = stopped
    ? o.pickedAt
      ? 3
      : o.readyAt
        ? 2
        : o.acceptedAt
          ? 1
          : 0
    : STEPS.findIndex((s) => s.key === o.status);
  const times: (string | null)[] = [
    timeOnly(o.placedAt),
    timeOnly(o.acceptedAt),
    timeOnly(o.readyAt),
    timeOnly(o.pickedAt),
    o.status === 'delivered' ? timeOnly(o.deliveredAt ?? o.closedAt) : null,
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
            <span className="step-dot">
              {state === 'done' ? (
                <Icon name="check" size={14} />
              ) : isStop ? (
                <Icon name="x" size={14} />
              ) : null}
            </span>
            <span className="grow">{s.label}</span>
            {!isStop && times[n] && <span className="small muted">{times[n]}</span>}
          </li>
        );
      })}
    </ol>
  );
}
