import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { formatINR } from '@momu/shared';
import { errorText } from '../api';
import { Icon } from '../components/icons';
import { ErrorBox, STATUS_TEXT, Spinner, VegDot, clock, timeLeft, useNow } from '../components/ui';
import { useAccept, useMe, useOrder, useReady, useReject } from '../queries';

const PREP_CHOICES = [10, 15, 20, 30, 45];
const REJECT_REASONS = [
  { id: 'item_not_available', label: 'Item not available' },
  { id: 'shop_closing', label: 'Shop closing' },
  { id: 'too_busy', label: 'Too busy right now' },
  { id: 'other', label: 'Other reason' },
];

/** Shop-Order / Shop-Alert: one order with Accept, Reject and Ready. */
export function OrderDetailPage() {
  const { id = '' } = useParams();
  const order = useOrder(id);
  const me = useMe();
  const now = useNow();
  const accept = useAccept();
  const reject = useReject();
  const ready = useReady();
  const [prep, setPrep] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');

  if (order.isPending) return <Spinner />;
  if (order.error) return <ErrorBox error={order.error} />;
  const o = order.data;
  const prepMin = prep ?? me.data?.avgPrepMin ?? 20;
  const actionError = accept.error ?? reject.error ?? ready.error;

  const count = o.items.reduce((n, i) => n + i.qty, 0);

  return (
    <section className="detail">
      <Link to="/orders" className="back only-phone">
        <Icon name="back" size={18} /> Orders
      </Link>

      <div className={`ticket status-${o.status}`}>
        <div className="ticket-head">
          <div className="grow">
            <span className="ticket-label">Order</span>
            <h2>{o.orderNo}</h2>
            <span className="small">
              For <b>{o.studentFirstName}</b> · placed {clock(o.placedAt)} ·{' '}
              {o.paymentMethod === 'cod' ? 'Cash on delivery (rider collects)' : 'Paid online'}
            </span>
          </div>
          <span className={`pill big status-${o.status}`}>{STATUS_TEXT[o.status]}</span>
        </div>

        <div className="ticket-items">
          <div className="row between ticket-sub">
            <span>
              {count} item{count === 1 ? '' : 's'}
            </span>
            <span>Amount</span>
          </div>
          {o.items.map((i) => (
            <div key={i.name} className="ticket-line">
              <span className="qty">{i.qty}×</span>
              <VegDot veg={i.isVeg} />
              <span className="grow">{i.name}</span>
              <span>{formatINR(i.linePaise)}</span>
            </div>
          ))}
          {o.studentNote && (
            <p className="note big-note">
              <Icon name="note" /> <span>
                <b>Cooking note:</b> {o.studentNote}
              </span>
            </p>
          )}
          <div className="row between line muted">
            <span>Packaging</span>
            <span>{formatINR(o.packagingPaise)}</span>
          </div>
          <div className="row between line total">
            <span>Food + packaging</span>
            <span>{formatINR(o.itemsPaise + o.packagingPaise)}</span>
          </div>
        </div>
      </div>

      {o.status === 'placed' && !rejecting && (
        <div className="card action">
          {o.answerBy && (
            <p className="urgent-box">
              <Icon name="clock" />
              <span>
                Answer in <b>{timeLeft(o.answerBy, now)}</b>, or the order is cancelled.
              </span>
            </p>
          )}
          <p className="label">How long to cook?</p>
          <div className="pills">
            {PREP_CHOICES.map((m) => (
              <button key={m} className={m === prepMin ? 'pill-btn on' : 'pill-btn'} onClick={() => setPrep(m)}>
                {m} min
              </button>
            ))}
          </div>
          <div className="row gap action-row">
            <button className="btn ghost big" onClick={() => setRejecting(true)}>
              <Icon name="x" /> Reject
            </button>
            <button
              className="btn primary grow big"
              disabled={accept.isPending}
              onClick={() => accept.mutate({ id: o.id, prepMin })}
            >
              <Icon name="check" /> {accept.isPending ? 'Accepting…' : `Accept · ready in ${prepMin} min`}
            </button>
          </div>
        </div>
      )}

      {o.status === 'placed' && rejecting && (
        <div className="card action">
          <p className="label">Why reject? The student gets a full refund.</p>
          <div className="reasons">
            {REJECT_REASONS.map((r) => (
              <label key={r.id} className={reason === r.id ? 'radio on' : 'radio'}>
                <input type="radio" name="reason" checked={reason === r.id} onChange={() => setReason(r.id)} />
                {r.label}
              </label>
            ))}
          </div>
          {reason === 'other' && (
            <input
              className="input"
              placeholder="Write the reason"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={200}
            />
          )}
          <div className="row gap action-row">
            <button className="btn ghost big" onClick={() => setRejecting(false)}>
              Go back
            </button>
            <button
              className="btn danger grow big"
              disabled={!reason || (reason === 'other' && !note.trim()) || reject.isPending}
              onClick={() => reject.mutate({ id: o.id, reason, note: note.trim() || undefined })}
            >
              Reject order
            </button>
          </div>
        </div>
      )}

      {o.status === 'accepted' && (
        <div className="card action">
          {o.readyBy && o.acceptedAt && (
            <div className="prep">
              <div className="row between">
                <span>
                  <Icon name="fire" size={18} /> Ready by <b>{clock(o.readyBy)}</b>
                </span>
                <span className="prep-left">{timeLeft(o.readyBy, now)} left</span>
              </div>
              <div className="prep-bar">
                <span style={{ width: `${prepDone(o.acceptedAt, o.readyBy, now)}%` }} />
              </div>
            </div>
          )}
          {/* Packing photo before Ready is [Approved] in the docs; it comes with photo upload. */}
          <button className="btn primary big" disabled={ready.isPending} onClick={() => ready.mutate(o.id)}>
            <Icon name="bag" /> {ready.isPending ? 'Saving…' : 'Food is packed: mark ready'}
          </button>
        </div>
      )}

      {o.status === 'ready' && (
        <p className="banner row gap">
          <Icon name="bike" /> Ready. Waiting for the rider to pick it up.
        </p>
      )}
      {o.cancelReason && <p className="banner">{o.cancelReason}</p>}
      {actionError && <p className="error-box">{errorText(actionError)}</p>}
      <p className="hint row gap">
        <Icon name="info" size={16} /> The student's phone number, address and delivery code are never shown to the shop.
      </p>
    </section>
  );
}

/** How much of the cooking time has passed, 0 to 100. */
function prepDone(fromIso: string, toIso: string, now: number) {
  const from = new Date(fromIso).getTime();
  const span = new Date(toIso).getTime() - from;
  return span > 0 ? Math.min(100, Math.max(0, ((now - from) / span) * 100)) : 100;
}
