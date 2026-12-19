import { lazy, Suspense, useState } from 'react';
import { Link, useParams } from 'react-router';
import { formatINR } from '@momu/shared';
import { errorText } from '../api';
import { Icon } from '../components/icons';
import { ErrorBox, Spinner, VegDot, clock, statusText, timeLeft, useNow } from '../components/ui';
import { t } from '../i18n';
import {
  useAccept,
  useMe,
  useMoreTime,
  useOrder,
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
        <Icon name="back" size={18} /> {t('Orders')}
      </Link>

      <div className={`ticket status-${o.status}`}>
        <div className="ticket-head">
          <div className="grow">
            <span className="ticket-label">{t('Order')}</span>
            <h2>{o.orderNo}</h2>
            <span className="small">
              {t('For')} <b>{o.studentFirstName}</b> · {t('placed {time}', { time: clock(o.placedAt) })} ·{' '}
              {t(o.paymentMethod === 'cod' ? 'Cash on delivery (rider collects)' : 'Paid online')}
              {o.acceptedBy && t(' · accepted by {name}', { name: o.acceptedBy })}
            </span>
          </div>
          <span className={`pill big status-${o.status}`}>{statusText(o.status)}</span>
        </div>

        <div className="ticket-items">
          <div className="row between ticket-sub">
            <span>{t(count === 1 ? '1 item' : '{n} items', { n: count })}</span>
            <span>{t('Amount')}</span>
          </div>
          {lines.map((i) => (
            <div key={i.id} className={i.removeAsked ? 'ticket-line struck-line' : 'ticket-line'}>
              {removing && (
                <input
                  type="checkbox"
                  className="pick"
                  aria-label={t('Remove {name}', { name: i.name })}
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
                  <span className="line-options urgent">{t('Asked to remove: out of stock')}</span>
                )}
              </span>
              <span>{formatINR(i.linePaise)}</span>
            </div>
          ))}
          {removed.map((i) => (
            <div key={i.id} className="ticket-line removed-line">
              <span className="qty">{i.qty}×</span>
              <span className="grow">
                {i.name} <span className="pill">{t('Removed')}</span>
              </span>
            </div>
          ))}
          {o.studentNote && (
            <p className="note big-note">
              <Icon name="note" />{' '}
              <span>
                <b>{t('Cooking note:')}</b> {o.studentNote}
              </span>
            </p>
          )}
          <div className="row between line muted">
            <span>{t('Packaging')}</span>
            <span>{formatINR(o.packagingPaise)}</span>
          </div>
          <div className="row between line total">
            <span>{t('Food + packaging')}</span>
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
                {t('Answer within')} <b>{timeLeft(o.answerBy, now)}</b>
                {t(', or the order is cancelled.')}
              </span>
            </p>
          )}
          <p className="label">{t('How long to cook?')}</p>
          <div className="pills">
            {PREP_CHOICES.map((m) => (
              <button
                key={m}
                className={m === prepMin ? 'pill-btn on' : 'pill-btn'}
                onClick={() => setPrep(m)}
              >
                {t('{n} min', { n: m })}
              </button>
            ))}
          </div>
          <div className="row gap action-row">
            <button className="btn ghost big" onClick={() => setRejecting(true)}>
              <Icon name="x" /> {t('Reject')}
            </button>
            <button
              className="btn primary grow big"
              disabled={accept.isPending}
              onClick={() => accept.mutate({ id: o.id, prepMin })}
            >
              <Icon name="check" />{' '}
              {accept.isPending ? t('Accepting…') : t('Accept · ready in {n} min', { n: prepMin })}
            </button>
          </div>
        </div>
      )}

      {o.status === 'placed' && rejecting && (
        <div className="card action">
          <p className="label">{t('Why reject? The student gets a full refund.')}</p>
          <div className="reasons">
            {REJECT_REASONS.map((r) => (
              <label key={r.id} className={reason === r.id ? 'radio on' : 'radio'}>
                <input
                  type="radio"
                  name="reason"
                  checked={reason === r.id}
                  onChange={() => setReason(r.id)}
                />
                {t(r.label)}
              </label>
            ))}
          </div>
          {reason === 'other' && (
            <input
              className="input"
              placeholder={t('Write the reason')}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={200}
            />
          )}
          <div className="row gap action-row">
            <button className="btn ghost big" onClick={() => setRejecting(false)}>
              {t('Go back')}
            </button>
            <button
              className="btn danger grow big"
              disabled={!reason || (reason === 'other' && !note.trim()) || reject.isPending}
              onClick={() => reject.mutate({ id: o.id, reason, note: note.trim() || undefined })}
            >
              {t('Reject order')}
            </button>
          </div>
        </div>
      )}

      {late && (
        <p className="banner red row gap">
          <Icon name="clock" />
          <span>
            {t(
              o.status === 'accepted'
                ? 'This order is late. Pack it as soon as you can, or tap “Need 10 more min”.'
                : 'Packed for 10+ minutes and no rider yet. Momu is looking for one.',
            )}
          </span>
        </p>
      )}

      {o.rider && ['accepted', 'ready', 'picked_up'].includes(o.status) && <RiderBox o={o} />}

      {o.status === 'accepted' && o.changeAnswerBy && (
        <p className="urgent-box">
          <Icon name="clock" />
          <span>
            {t('Waiting for {name} to OK the change:', { name: o.studentFirstName })}{' '}
            <b>{timeLeft(o.changeAnswerBy, now)}</b>
            {t(' left. If there is no answer, the order is cancelled.')}
          </span>
        </p>
      )}

      {o.status === 'accepted' && removing && (
        <div className="card action">
          <p className="label">{t('Tick the items that ran out')}</p>
          <p className="small muted">
            {t('{name} is asked to OK the order without them, or cancel. You can’t remove every item: reject the order instead.', { name: o.studentFirstName })}
          </p>
          <div className="row gap action-row">
            <button className="btn ghost big" onClick={() => setRemoving(null)}>
              {t('Go back')}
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
              {removing.length === 0
                ? t('Ask to remove items')
                : t(removing.length === 1 ? 'Ask to remove 1 item' : 'Ask to remove {n} items', { n: removing.length })}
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
                  <Icon name="fire" size={18} /> {t('Ready by')} <b>{clock(o.readyBy)}</b>
                </span>
                <span className="prep-left">{t('{time} left', { time: timeLeft(o.readyBy, now) })}</span>
              </div>
              <div className="prep-bar">
                <span style={{ width: `${prepDone(o.acceptedAt, o.readyBy, now)}%` }} />
              </div>
            </div>
          )}
          {/* Packing photo before Ready is [Approved] in the docs; it comes with photo upload. */}
          <button
            className="btn primary big"
            disabled={ready.isPending || !!o.changeAskedAt}
            onClick={() => ready.mutate(o.id)}
          >
            <Icon name="bag" /> {t(ready.isPending ? 'Saving…' : 'Food is packed: mark ready')}
          </button>
          <div className="row gap action-row">
            <button
              className="btn grow"
              disabled={o.extraPrepMin > 0 || moreTime.isPending}
              onClick={() => moreTime.mutate(o.id)}
              title={o.extraPrepMin > 0 ? t('Already added once') : undefined}
            >
              <Icon name="clock" size={18} />{' '}
              {o.extraPrepMin > 0 ? t('+{n} min added', { n: o.extraPrepMin }) : t('Need 10 more min')}
            </button>
            <button
              className="btn grow danger"
              disabled={!!o.changeAskedAt || lines.length < 2}
              onClick={() => setRemoving([])}
              title={
                lines.length < 2
                  ? t('Only one item in this order: send a report from Help')
                  : undefined
              }
            >
              <Icon name="x" size={18} /> {t('Item out of stock')}
            </button>
          </div>
        </div>
      )}

      {o.status === 'ready' && (
        <div className="card action">
          <p className="row gap">
            <Icon name="bike" />{' '}
            <span className="grow">
              {o.rider
                ? t('Packed. {name} is coming for it.', { name: o.rider.name })
                : t('Packed. Waiting for a rider to take the order.')}
            </span>
          </p>
          {o.rider && (
            <button
              className="btn big"
              disabled={riderTook.isPending}
              onClick={() => riderTook.mutate(o.id)}
            >
              <Icon name="check" /> {t('Rider took the order')}
            </button>
          )}
          {o.rider && (
            <p className="small muted">
              {t('Tap this only if the rider left with the food but forgot to tap Picked up.')}
            </p>
          )}
        </div>
      )}

      {o.status === 'picked_up' && o.pickedAt && (
        <p className="banner success row gap">
          <Icon name="check" />{' '}
          {t('Picked up at {time}. On the way to {name}.', { time: clock(o.pickedAt), name: o.studentFirstName })}
        </p>
      )}
      {o.cancelReason && <p className="banner">{t(o.cancelReason)}</p>}
      {actionError && <p className="error-box">{errorText(actionError)}</p>}
      <p className="hint row gap">
        <Icon name="info" size={16} />{' '}
        {t("The student's phone number, address and delivery code are never shown to the shop.")}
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
              ? t('Has the food')
              : r.atShop
                ? t('At your shop now')
                : r.etaMin
                  ? t('About {n} min away', { n: r.etaMin })
                  : t('On the way to your shop')}
          </span>
        </span>
        {r.atShop && o.status !== 'picked_up' && <span className="pill status-ready">{t('At shop')}</span>}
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
