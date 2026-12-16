import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { formatINR } from '@momu/shared';
import { errorText } from '../api';
import { Icon } from '../components/icons';
import { shrinkPhoto, type ShrunkPhoto } from '../components/photo';
import { ErrorBox, STATUS_TEXT, Spinner, VegDot, clock, timeLeft, useNow } from '../components/ui';
import {
  useAccept,
  useMe,
  useMoreTime,
  useOrder,
  usePackingPhoto,
  useReady,
  useReject,
  useRemoveItems,
  useRiderTook,
} from '../queries';
import type { ShopOrder } from '../types';
import { isLate } from './OrdersPage';

/** The map loads only when a rider is on the way (Leaflet is big). */
const RiderMap = lazy(() => import('../components/RiderMap'));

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
  const moreTime = useMoreTime();
  const removeItems = useRemoveItems();
  const riderTook = useRiderTook();
  const [prep, setPrep] = useState<number | null>(null);
  const [removing, setRemoving] = useState<string[] | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');

  if (order.isPending) return <Spinner />;
  if (order.error) return <ErrorBox error={order.error} />;
  const o = order.data;
  const prepMin = prep ?? me.data?.avgPrepMin ?? 20;
  const actionError =
    accept.error ??
    reject.error ??
    ready.error ??
    moreTime.error ??
    removeItems.error ??
    riderTook.error;

  const lines = o.items.filter((i) => !i.removedAt);
  const removed = o.items.filter((i) => i.removedAt);
  const count = lines.reduce((n, i) => n + i.qty, 0);
  const late = isLate(o, now);
  const pick = (id: string) =>
    setRemoving((r) => (r ? (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]) : [id]));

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
              {o.acceptedBy && <> · accepted by {o.acceptedBy}</>}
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
          {lines.map((i) => (
            <div key={i.id} className={i.removeAsked ? 'ticket-line struck-line' : 'ticket-line'}>
              {removing && (
                <input
                  type="checkbox"
                  className="pick"
                  aria-label={`Remove ${i.name}`}
                  checked={removing.includes(i.id)}
                  onChange={() => pick(i.id)}
                />
              )}
              <span className="qty">{i.qty}×</span>
              <VegDot veg={i.isVeg} />
              <span className="grow">
                <span className="line-name">{i.name}</span>
                {i.options.length > 0 && (
                  <span className="line-options">{i.options.map((x) => x.name).join(' · ')}</span>
                )}
                {i.removeAsked && (
                  <span className="line-options urgent">Asked to remove: out of stock</span>
                )}
              </span>
              <span>{formatINR(i.linePaise)}</span>
            </div>
          ))}
          {removed.map((i) => (
            <div key={i.id} className="ticket-line removed-line">
              <span className="qty">{i.qty}×</span>
              <span className="grow">
                {i.name} <span className="pill">Removed</span>
              </span>
            </div>
          ))}
          {o.studentNote && (
            <p className="note big-note">
              <Icon name="note" />{' '}
              <span>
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
              <button
                key={m}
                className={m === prepMin ? 'pill-btn on' : 'pill-btn'}
                onClick={() => setPrep(m)}
              >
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
              <Icon name="check" />{' '}
              {accept.isPending ? 'Accepting…' : `Accept · ready in ${prepMin} min`}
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
                <input
                  type="radio"
                  name="reason"
                  checked={reason === r.id}
                  onChange={() => setReason(r.id)}
                />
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

      {late && (
        <p className="banner red row gap">
          <Icon name="clock" />
          <span>
            {o.status === 'accepted'
              ? 'This order is late. Pack it as soon as you can, or tap “Need 10 more min”.'
              : 'Packed for 10+ minutes and no rider yet. Momu is looking for one.'}
          </span>
        </p>
      )}

      {o.rider && ['accepted', 'ready', 'picked_up'].includes(o.status) && <RiderBox o={o} />}

      {o.status === 'accepted' && o.changeAnswerBy && (
        <p className="urgent-box">
          <Icon name="clock" />
          <span>
            Waiting for {o.studentFirstName} to OK the change:{' '}
            <b>{timeLeft(o.changeAnswerBy, now)}</b> left. If there is no answer, the order is
            cancelled.
          </span>
        </p>
      )}

      {o.status === 'accepted' && removing && (
        <div className="card action">
          <p className="label">Tick the items that ran out</p>
          <p className="small muted">
            {o.studentFirstName} is asked to OK the order without them, or cancel. You can’t remove
            every item: reject the order instead.
          </p>
          <div className="row gap action-row">
            <button className="btn ghost big" onClick={() => setRemoving(null)}>
              Go back
            </button>
            <button
              className="btn danger grow big"
              disabled={
                removing.length === 0 || removing.length >= lines.length || removeItems.isPending
              }
              onClick={() =>
                removeItems.mutate(
                  { id: o.id, itemIds: removing },
                  { onSuccess: () => setRemoving(null) },
                )
              }
            >
              Ask to remove {removing.length || ''} item{removing.length === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      )}

      {o.status === 'accepted' && !removing && (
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
          <ReadyWithPhoto
            disabled={!!o.changeAskedAt}
            saving={ready.isPending}
            onReady={(photo) => ready.mutate({ id: o.id, packingPhoto: { mime: photo.mime, base64: photo.base64 } })}
          />
          <div className="row gap action-row">
            <button
              className="btn grow"
              disabled={o.extraPrepMin > 0 || moreTime.isPending}
              onClick={() => moreTime.mutate(o.id)}
              title={o.extraPrepMin > 0 ? 'Already added once' : undefined}
            >
              <Icon name="clock" size={18} />{' '}
              {o.extraPrepMin > 0 ? `+${o.extraPrepMin} min added` : 'Need 10 more min'}
            </button>
            <button
              className="btn grow danger"
              disabled={!!o.changeAskedAt || lines.length < 2}
              onClick={() => setRemoving([])}
              title={
                lines.length < 2
                  ? 'Only one item in this order: send a report from Help'
                  : undefined
              }
            >
              <Icon name="x" size={18} /> Item out of stock
            </button>
          </div>
        </div>
      )}

      {o.status === 'ready' && (
        <div className="card action">
          <PackingPhoto order={o} />
          <p className="row gap">
            <Icon name="bike" />{' '}
            <span className="grow">
              {o.rider
                ? `Packed. ${o.rider.name} is coming for it.`
                : 'Packed. Waiting for a rider to take the order.'}
            </span>
          </p>
          {o.rider && (
            <button
              className="btn big"
              disabled={riderTook.isPending}
              onClick={() => riderTook.mutate(o.id)}
            >
              <Icon name="check" /> Rider took the order
            </button>
          )}
          {o.rider && (
            <p className="small muted">
              Tap this only if the rider left with the food but forgot to tap Picked up.
            </p>
          )}
        </div>
      )}

      {o.status === 'picked_up' && o.pickedAt && (
        <p className="banner success row gap">
          <Icon name="check" /> Picked up at {clock(o.pickedAt)}. On the way to {o.studentFirstName}
          .
        </p>
      )}
      {o.cancelReason && <p className="banner">{o.cancelReason}</p>}
      {actionError && <p className="error-box">{errorText(actionError)}</p>}
      <p className="hint row gap">
        <Icon name="info" size={16} /> The student's phone number, address and delivery code are
        never shown to the shop.
      </p>
    </section>
  );
}

/** The rider coming for the order: name, short code and how far (doc 02 P-ORD-05). */
function RiderBox({ o }: { o: ShopOrder }) {
  const r = o.rider!;
  const showMap = o.status !== 'picked_up' && !r.atShop && r.location && o.shopPoint;
  return (
    <div className="card rider-box-wrap">
      <div className="row gap rider-box">
        <span className="rider-avatar" aria-hidden>
          {r.name.slice(0, 1)}
        </span>
        <span className="grow">
          <strong className="block">
            {r.name} <span className="muted small">· {r.code}</span>
          </strong>
          <span className="small muted">
            {o.status === 'picked_up'
              ? 'Has the food'
              : r.atShop
                ? 'At your shop now'
                : r.etaMin
                  ? `About ${r.etaMin} min away`
                  : 'On the way to your shop'}
          </span>
        </span>
        {r.atShop && o.status !== 'picked_up' && <span className="pill status-ready">At shop</span>}
      </div>
      {showMap && (
        <Suspense fallback={<div className="rider-map loading" />}>
          <RiderMap rider={r.location!} shop={o.shopPoint!} />
        </Suspense>
      )}
    </div>
  );
}

/** How much of the cooking time has passed, 0 to 100. */
function prepDone(fromIso: string, toIso: string, now: number) {
  const from = new Date(fromIso).getTime();
  const span = new Date(toIso).getTime() - from;
  return span > 0 ? Math.min(100, Math.max(0, ((now - from) / span) * 100)) : 100;
}

/**
 * "Food is packed" (doc 02 P-ORD-08): opens the camera (not the gallery) for a photo of the
 * sealed packet, shows it with Retake, then marks Ready. The photo protects the shop when a
 * student says something was missing.
 */
function ReadyWithPhoto({
  disabled,
  saving,
  onReady,
}: {
  disabled: boolean;
  saving: boolean;
  onReady: (photo: ShrunkPhoto) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<ShrunkPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => void (photo && URL.revokeObjectURL(photo.previewUrl)), [photo]);

  const take = () => {
    setError(null);
    if (input.current) input.current.value = ''; // the same photo again still counts as a change
    input.current?.click();
  };
  const got = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      setPhoto(await shrinkPhoto(file));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => void got(e.target.files?.[0])}
      />
      {photo ? (
        <div className="packing-check">
          <img src={photo.previewUrl} alt="Packing photo" />
          <div className="stack tight grow">
            <strong>Is the packet sealed?</strong>
            <span className="small muted">The rider and Momu see this photo if there is a complaint.</span>
          </div>
        </div>
      ) : (
        <p className="small muted packing-hint">
          <Icon name="camera" size={16} /> Take a photo of the sealed packet to mark it ready.
        </p>
      )}
      {error && <p className="error-box">{error}</p>}
      {photo ? (
        <div className="row gap">
          <button className="btn grow" disabled={saving} onClick={take}>
            <Icon name="camera" size={18} /> Retake
          </button>
          <button className="btn primary big grow" disabled={saving || disabled} onClick={() => onReady(photo)}>
            <Icon name="bag" /> {saving ? 'Saving…' : 'Mark ready'}
          </button>
        </div>
      ) : (
        <button className="btn primary big" disabled={disabled || busy} onClick={take}>
          <Icon name="camera" /> {busy ? 'Getting the photo ready…' : 'Food is packed: take photo'}
        </button>
      )}
    </>
  );
}

/** The packing photo taken at Ready, small, tap to see it big. */
function PackingPhoto({ order }: { order: ShopOrder }) {
  const photo = usePackingPhoto(order);
  if (!photo.data) return null;
  return (
    <a className="packing-check" href={photo.data} target="_blank" rel="noreferrer">
      <img src={photo.data} alt="Packing photo" />
      <span className="small muted grow">Packing photo, taken at Ready.</span>
    </a>
  );
}
