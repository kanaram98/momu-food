import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { formatINR } from '@momu/shared';
import { ApiError, errorText } from '../api';
import { cartActions, useCart } from '../cart';
import { BillCard, money, Stepper } from '../components/cart';
import { ErrorBox, LABEL_TEXT, Spinner, VegDot } from '../components/ui';
import { useAddressInUse, usePlaceOrder, useQuote } from '../queries';

const UNAVAILABLE_TEXT = {
  out_of_stock: 'Out of stock: left out of the bill',
  removed: 'No longer on the menu',
} as const;

/**
 * Cart and checkout (doc 01 S-CART-01..04, S-PAY-01, 03). The cart is checked against the live
 * menu by the server, which also gives the bill. Only cash on delivery for now.
 */
export function CartPage() {
  const cart = useCart();
  const navigate = useNavigate();
  const address = useAddressInUse();
  const a = address.data;
  const place = usePlaceOrder();
  const [priceNotice, setPriceNotice] = useState<string | null>(null);

  // What the server checks: only the items and quantities (prices always come from the server),
  // so a price update in the cart doesn't ask again.
  const itemsKey = cart?.lines.map((l) => `${l.menuItemId}:${l.qty}`).join(',');
  const quoteInput = useMemo(
    () =>
      cart
        ? {
            shopId: cart.shopId,
            items: cart.lines.map((l) => ({ menuItemId: l.menuItemId, qty: l.qty })),
            addressId: a?.id,
          }
        : null,
    [cart?.shopId, itemsKey, a?.id],
  );
  const quote = useQuote(address.isPending ? null : quoteInput);
  const q = quote.isPlaceholderData ? undefined : quote.data;

  // Changed prices are updated, with a notice (S-CART-02).
  useEffect(() => {
    if (!q || !cart) return;
    const changed = q.lines.filter((l) => {
      const mine = cart.lines.find((c) => c.menuItemId === l.menuItemId);
      return mine && l.unitPaise > 0 && mine.pricePaise !== l.unitPaise;
    });
    if (changed.length) {
      setPriceNotice(
        `Price updated: ${changed
          .map((l) => {
            const old = cart.lines.find((c) => c.menuItemId === l.menuItemId)!.pricePaise;
            return `${l.name} ${money(old)} → ${money(l.unitPaise)}`;
          })
          .join(', ')}`,
      );
      cartActions.refreshPrices(q.lines);
    }
  }, [q, cart]);

  if (!cart) {
    return (
      <section className="stack">
        <h2>Your cart</h2>
        <p className="empty">Your cart is empty.</p>
        <Link to="/" className="btn primary">
          Find food
        </Link>
      </section>
    );
  }

  const placeOrder = () => {
    if (!q || !a) return;
    place.mutate(
      {
        shopId: cart.shopId,
        items: cart.lines.map((l) => ({ menuItemId: l.menuItemId, qty: l.qty })),
        addressId: a.id,
        paymentMethod: 'cod',
        idempotencyKey: cart.checkoutKey,
        note: cart.note.trim() || undefined,
        expectedTotalPaise: q.bill.total, // the total shown on this screen
      },
      {
        onSuccess: (order) => {
          cartActions.clear();
          navigate(`/orders/${order.id}?placed=1`, { replace: true });
        },
        // Something changed on the server (price, stock, shop closed): show the new state.
        onError: (e) => {
          if (e instanceof ApiError && (e.status === 409 || e.status === 400)) void quote.refetch();
        },
      },
    );
  };

  const lineState = (menuItemId: string) => q?.lines.find((l) => l.menuItemId === menuItemId)?.unavailable ?? null;
  const placeDisabled = !q || !q.canPlace || !a || place.isPending || quote.isFetching;

  return (
    <section className="stack">
      <Link to={`/shops/${cart.shopId}`} className="back">
        ← {cart.shopName}
      </Link>
      <h2>Your cart</h2>

      {priceNotice && <p className="banner amber">{priceNotice}</p>}

      <div className="card list">
        {cart.lines.map((l) => {
          const gone = lineState(l.menuItemId);
          return (
            <div key={l.menuItemId} className={gone ? 'item-row out' : 'item-row'}>
              <VegDot veg={l.isVeg} />
              <div className="grow">
                <div className="item-name">{l.name}</div>
                {gone ? (
                  <div className="small out-text">{UNAVAILABLE_TEXT[gone]}</div>
                ) : (
                  <div className="small muted">
                    {money(l.pricePaise)} × {l.qty} = {money(l.pricePaise * l.qty)}
                  </div>
                )}
              </div>
              {gone ? (
                <button type="button" className="btn small" onClick={() => cartActions.remove(l.menuItemId)}>
                  Remove
                </button>
              ) : (
                <Stepper qty={l.qty} label={l.name} onChange={(n) => cartActions.setQty(l.menuItemId, n)} />
              )}
            </div>
          );
        })}
        <Link to={`/shops/${cart.shopId}`} className="add-more">
          + Add more items
        </Link>
      </div>

      <label className="field">
        Note for the shop (optional)
        <textarea
          className="input"
          maxLength={200}
          placeholder="For example: less spicy, no onion"
          value={cart.note}
          onChange={(e) => cartActions.setNote(e.target.value)}
        />
        <span className="small muted">{cart.note.length}/200</span>
      </label>

      <div className="card stack tight">
        <div className="row between">
          <strong>Deliver to</strong>
          <Link to={a ? '/addresses?back=/cart' : '/addresses/new?back=/cart'} className="btn link small">
            {a ? 'Change' : 'Add an address'}
          </Link>
        </div>
        {address.isPending ? (
          <Spinner />
        ) : a ? (
          <>
            <span>
              <span className="pill">{LABEL_TEXT[a.label]}</span> {a.addressLine}
            </span>
            {a.landmark && <span className="small muted">Near {a.landmark}</span>}
          </>
        ) : (
          <span className="small muted">Add the address where you'll meet the rider.</span>
        )}
      </div>

      {quote.error && <ErrorBox error={quote.error} />}
      {!q && !quote.error && <Spinner />}
      {q && <BillCard bill={q.bill} tripMeters={q.tripMeters} />}

      <div className="card stack tight">
        <strong>Payment</strong>
        <label className="row gap pay-option">
          <input type="radio" name="pay" checked readOnly />
          <span className="grow">
            Cash on delivery
            <span className="block small muted">Pay the rider in cash when the food arrives.</span>
          </span>
        </label>
        <span className="small muted">Paying online in the app comes later.</span>
      </div>

      {q?.problems.map((p) => (
        <p key={p.code} className="banner amber">
          {p.message}
        </p>
      ))}
      {place.error && <p className="error-box">{errorText(place.error)}</p>}

      <button type="button" className="btn primary place-btn" disabled={placeDisabled} onClick={placeOrder}>
        {place.isPending ? 'Placing your order…' : q ? `Place order · ${formatINR(q.bill.total)}` : 'Place order'}
      </button>
      <p className="hint">You can cancel for free until the shop accepts your order.</p>
    </section>
  );
}
