import { Link, useParams } from 'react-router';
import { DRAFT_SETTINGS, formatINR } from '@momu/shared';
import { STATUS_SHORT, whenText } from '../components/orderStatus';
import { Icon } from '../components/icons';
import { ErrorBox, Spinner } from '../components/ui';
import { useOrder, useProfile } from '../queries';

/**
 * Order receipt (doc 01 S-HIS-03): a clean page to keep, print or save as PDF (the phone's
 * Print › Save as PDF). It is a summary of the order, not the shop's GST invoice.
 */
export function ReceiptPage() {
  const { id = '' } = useParams();
  const order = useOrder(id);
  const profile = useProfile();
  if (order.isPending) return <Spinner />;
  if (order.error) return <ErrorBox error={order.error} />;
  const o = order.data;
  const s = DRAFT_SETTINGS;
  const kept = o.items.filter((i) => !i.removedAt);
  const lines: [string, number][] = [
    ['Item total', o.itemsPaise],
    ...(o.packagingPaise ? ([['Packaging', o.packagingPaise]] as [string, number][]) : []),
    [`GST on food (${s.foodGstPercent}%)`, o.gstFoodPaise],
    ['Delivery fee', o.deliveryFeePaise],
    [`GST on delivery (${s.serviceGstPercent}%)`, o.deliveryGstPaise],
    ['Platform fee', o.platformFeePaise],
    [`GST on platform fee (${s.serviceGstPercent}%)`, o.platformGstPaise],
    ...(o.duesPaise ? ([['Previous dues', o.duesPaise]] as [string, number][]) : []),
    ...(o.creditUsedPaise ? ([['Momu credit', -o.creditUsedPaise]] as [string, number][]) : []),
  ];

  return (
    <section className="stack">
      <div className="row between no-print">
        <Link to={`/orders/${o.id}`} className="btn link">
          <Icon name="back" size={18} /> Order
        </Link>
        <button type="button" className="btn primary small" onClick={() => window.print()}>
          <Icon name="print" size={18} /> Print or save PDF
        </button>
      </div>

      <article className="receipt card">
        <header className="receipt-head">
          <span className="receipt-brand">
            Momu <span>Foods</span>
          </span>
          <span className="small muted">Order receipt</span>
        </header>
        <div className="receipt-meta">
          <div>
            <span className="label">Order</span>
            <strong className="block">{o.orderNo}</strong>
          </div>
          <div>
            <span className="label">Date</span>
            <strong className="block">{whenText(o.placedAt)}</strong>
          </div>
          <div>
            <span className="label">Status</span>
            <strong className="block">{STATUS_SHORT[o.status]}</strong>
          </div>
        </div>
        <div className="receipt-meta two">
          <div>
            <span className="label">From</span>
            <strong className="block">{o.shop.name}</strong>
          </div>
          <div>
            <span className="label">For</span>
            <strong className="block">{profile.data?.name ?? 'You'}</strong>
            <span className="small muted">{o.dropSnapshot.line}</span>
          </div>
        </div>

        <table className="receipt-table">
          <thead>
            <tr>
              <th>Item</th>
              <th className="num">Qty</th>
              <th className="num">Price</th>
              <th className="num">Amount</th>
            </tr>
          </thead>
          <tbody>
            {kept.map((i) => (
              <tr key={i.id}>
                <td>
                  {i.name}
                  {i.options.length > 0 && (
                    <span className="block small muted">
                      {i.options.map((x) => x.name).join(', ')}
                    </span>
                  )}
                </td>
                <td className="num">{i.qty}</td>
                <td className="num">{formatINR(i.unitPaise)}</td>
                <td className="num">{formatINR(i.linePaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="receipt-bill">
          {lines.map(([label, paise]) => (
            <div key={label} className="row between">
              <span>{label}</span>
              <span>{paise < 0 ? `−${formatINR(-paise)}` : formatINR(paise)}</span>
            </div>
          ))}
          <div className="row between receipt-total">
            <span>{o.status === 'delivered' ? 'Paid' : 'Total'}</span>
            <span>{formatINR(o.grandTotalPaise)}</span>
          </div>
          <span className="small muted">
            {o.paymentMethod === 'cod' ? 'Cash on delivery' : 'Paid online'}
            {o.status === 'cancelled' || o.status === 'rejected' || o.status === 'expired'
              ? ' · not charged'
              : ''}
          </span>
        </div>
        <footer className="small muted receipt-foot">
          This is a summary of your Momu order, not a GST invoice. Keep it for your records.
        </footer>
      </article>
    </section>
  );
}
