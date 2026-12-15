import { useState } from 'react';
import { useNavigate } from 'react-router';
import { errorText } from '../api';
import { useCart } from '../cart';
import { reorder } from '../reorder';
import type { Order } from '../types';
import { ConfirmDialog } from './cart';
import { Icon } from './icons';

/** "Order again": the past order's items go back in the cart, then the cart opens (S-HIS-02). */
export function ReorderButton({ order, className = 'btn' }: { order: Order; className?: string }) {
  const cart = useCart();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setAsking(false);
    setBusy(true);
    setError(null);
    try {
      const r = await reorder(order);
      if (r.added === 0)
        setError(`None of these items can be ordered now: ${r.skipped.join(', ')}`);
      else navigate('/cart', { state: { skipped: r.skipped } });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={className}
        disabled={busy}
        onClick={(e) => {
          e.preventDefault(); // inside an order card link
          if (cart) setAsking(true);
          else void go();
        }}
      >
        <Icon name="repeat" size={18} /> {busy ? 'Adding…' : 'Order again'}
      </button>
      {error && <p className="error-box">{error}</p>}
      {asking && cart && (
        <ConfirmDialog
          title="Replace your cart?"
          text={`Your cart has items from ${cart.shopName}. Put this order from ${order.shop.name} in the cart instead?`}
          keepText="Keep cart"
          goText="Replace"
          onKeep={() => setAsking(false)}
          onGo={() => void go()}
        />
      )}
    </>
  );
}
