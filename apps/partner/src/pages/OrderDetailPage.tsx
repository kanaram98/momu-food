import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { formatINR } from '@momu/shared';
import { errorText } from '../api';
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

  return (
    <section className="detail">
      <Link to="/orders" className="back">
        ← Orders
      </Link>
      <div className="row between">
        <h2>{o.orderNo}</h2>
        <span className={`pill status-${o.status}`}>{STATUS_TEXT[o.status]}</span>
      </div>
      <p className="muted">
        For {o.studentFirstName} · placed {clock(o.placedAt)} ·{' '}
        {o.paymentMethod === 'cod' ? 'Cash on delivery (rider collects)' : 'Paid online'}
      </p>

      <div className="card">
        {o.items.map((i) => (
          <div key={i.name} className="row between line">
            <span>
              <VegDot veg={i.isVeg} /> {i.qty} × {i.name}
            </span>
            <span>{formatINR(i.linePaise)}</span>
          </div>
        ))}
        <div className="row between line muted">
          <span>Packaging</span>
          <span>{formatINR(o.packagingPaise)}</span>
        </div>
        <div className="row between line total">
          <span>Food + packaging</span>
          <span>{formatINR(o.itemsPaise + o.packagingPaise)}</span>
        </div>
        {o.studentNote && <p className="note">Cooking note: {o.studentNote}</p>}
      </div>
      <p className="hint">The student's phone number, address and delivery code are never shown to the shop.</p>

      {o.status === 'placed' && !rejecting && (
        <div className="card action">
          {o.answerBy && <p className="urgent">Answer in {timeLeft(o.answerBy, now)}, or the order is cancelled.</p>}
          <p className="label">Cooking time</p>
          <div className="pills">
            {PREP_CHOICES.map((m) => (
              <button key={m} className={m === prepMin ? 'pill-btn on' : 'pill-btn'} onClick={() => setPrep(m)}>
                {m} min
              </button>
            ))}
          </div>
          <div className="row gap">
            <button className="btn ghost" onClick={() => setRejecting(true)}>
              Reject
            </button>
            <button
              className="btn primary grow"
              disabled={accept.isPending}
              onClick={() => accept.mutate({ id: o.id, prepMin })}
            >
              {accept.isPending ? 'Accepting…' : `Accept · ready in ${prepMin} min`}
            </button>
          </div>
        </div>
      )}

      {o.status === 'placed' && rejecting && (
        <div className="card action">
          <p className="label">Why reject? The student gets a full refund.</p>
          <div className="stack">
            {REJECT_REASONS.map((r) => (
              <label key={r.id} className="radio">
                <input type="radio" name="reason" checked={reason === r.id} onChange={() => setReason(r.id)} />
                {r.label}
              </label>
            ))}
            {reason === 'other' && (
              <input
                className="input"
                placeholder="Write the reason"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={200}
              />
            )}
          </div>
          <div className="row gap">
            <button className="btn ghost" onClick={() => setRejecting(false)}>
              Go back
            </button>
            <button
              className="btn danger grow"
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
          {o.readyBy && (
            <p>
              Ready by {clock(o.readyBy)} ({timeLeft(o.readyBy, now)} left)
            </p>
          )}
          {/* Packing photo before Ready is [Approved] in the docs; it comes with photo upload. */}
          <button className="btn primary" disabled={ready.isPending} onClick={() => ready.mutate(o.id)}>
            {ready.isPending ? 'Saving…' : 'Mark ready'}
          </button>
        </div>
      )}

      {o.status === 'ready' && <p className="banner">Ready. Waiting for the rider to pick it up.</p>}
      {o.cancelReason && <p className="banner">{o.cancelReason}</p>}
      {actionError && <p className="error-box">{errorText(actionError)}</p>}
    </section>
  );
}
