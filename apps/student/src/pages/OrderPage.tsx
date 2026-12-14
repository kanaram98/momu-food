import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { formatINR, isFinished } from '@momu/shared';
import { errorText } from '../api';
import { BillCard, ConfirmDialog, money } from '../components/cart';
import { STATUS_TEXT, statusTone, whenText } from '../components/orderStatus';
import { ErrorBox, LABEL_TEXT, Spinner, VegDot } from '../components/ui';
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

  return (
    <section className="stack">
      <Link to="/orders" className="back">
        ← Your orders
      </Link>

      {justPlaced && live && <p className="banner">Order placed! {o.shop.name} will see it now.</p>}

      <div className="card stack">
        <div className="row between">
          <h2>{o.shop.name}</h2>
          <span className={`status-pill ${statusTone(o.status)}`}>{o.status.replace('_', ' ')}</span>
        </div>
        <strong>{STATUS_TEXT[o.status]}</strong>
        {o.status === 'accepted' && o.prepMin && (
          <span className="small muted">The shop said about {o.prepMin} minutes to prepare.</span>
        )}
        {o.cancelReason && <span className="small muted">{o.cancelReason}</span>}
        <span className="small muted">
          Order {o.orderNo} · placed {whenText(o.placedAt)}
        </span>
      </div>

      {live && o.deliveryCode && (
        <div className="card code-card">
          <span className="small">Delivery code</span>
          <span className="delivery-code" aria-label={`Delivery code ${o.deliveryCode.split('').join(' ')}`}>
            {o.deliveryCode}
          </span>
          <span className="small">Share this code only when you get your food.</span>
        </div>
      )}

      <div className="card stack tight">
        <strong>Deliver to</strong>
        <span>
          {d.label && <span className="pill">{LABEL_TEXT[d.label]}</span>} {d.line}
        </span>
        {d.landmark && <span className="small muted">Near {d.landmark}</span>}
        {d.riderNote && <span className="note">Note for the rider: {d.riderNote}</span>}
      </div>

      <div className="card list">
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
