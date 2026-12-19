import { Link } from 'react-router';
import { formatINR } from '@momu/shared';
import { whenText } from '../components/orderStatus';
import { Icon } from '../components/icons';
import { ErrorBox, Spinner } from '../components/ui';
import { useWallet } from '../queries';
import type { CreditKind } from '../types';

const KIND_TEXT: Record<CreditKind, string> = {
  refund: 'Refund',
  late_credit: 'Late delivery',
  goodwill_credit: 'From Momu',
  promo_credit: 'Offer',
  used: 'Used on an order',
  given_back: 'Given back',
};

/**
 * Momu credit (doc 01 S-WAL-01) and dues (S-WAL-02): the balance, every addition and use with
 * its order, and fees still to pay. Credit comes from refunds and late deliveries; it is used
 * on the next order automatically and can't be taken out as cash.
 */
export function CreditPage() {
  const wallet = useWallet();
  if (wallet.isPending) return <Spinner />;
  if (wallet.error) return <ErrorBox error={wallet.error} />;
  const w = wallet.data;

  return (
    <section className="stack">
      <Link to="/account" className="page-head">
        <span className="round-btn small" aria-hidden>
          <Icon name="back" />
        </span>
        <strong className="grow">Momu credit</strong>
      </Link>

      <div className="wallet-hero">
        <Icon name="wallet" size={30} />
        <div className="stack tight">
          <span className="small">Your balance</span>
          <span className="wallet-amount">{formatINR(w.balancePaise)}</span>
        </div>
      </div>
      <p className="hint">
        Credit comes from refunds and late deliveries. It’s used on your next order by itself (you
        can switch it off in the cart). It can’t be taken out as cash.
      </p>

      {w.duesPaise > 0 && (
        <div className="card stack dues-card">
          <div className="row between">
            <strong>To pay with your next order</strong>
            <strong className="dues-total">{formatINR(w.duesPaise)}</strong>
          </div>
          {w.dues.map((d) => (
            <Link key={d.id} to={`/orders/${d.orderId}`} className="row between small muted">
              <span>{d.reason}</span>
              <span>{formatINR(d.amountPaise)}</span>
            </Link>
          ))}
        </div>
      )}

      <div className="card">
        <h3 className="card-title">History</h3>
        {w.entries.length === 0 && <p className="small muted">No credit yet.</p>}
        {w.entries.map((e) => {
          const plus = e.amountPaise > 0;
          const row = (
            <>
              <span className="grow stack tight">
                <strong>{KIND_TEXT[e.kind]}</strong>
                <span className="small muted">
                  {e.note} · {whenText(e.createdAt)}
                </span>
              </span>
              <span className={plus ? 'wallet-plus' : 'wallet-minus'}>
                {plus ? '+' : '−'}
                {formatINR(Math.abs(e.amountPaise))}
              </span>
            </>
          );
          return e.order ? (
            <Link key={e.id} to={`/orders/${e.order.id}`} className="wallet-row">
              {row}
            </Link>
          ) : (
            <div key={e.id} className="wallet-row">
              {row}
            </div>
          );
        })}
      </div>
    </section>
  );
}
