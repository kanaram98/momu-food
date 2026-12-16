import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { formatINR, ORDER_RULES } from '@momu/shared';
import { ApiError, errorText } from '../api';
import { cartActions, useCart } from '../cart';
import { BillCard, money, Stepper } from '../components/cart';
import { FoodArt } from '../components/FoodArt';
import { Icon } from '../components/icons';
import { ErrorBox, LABEL_TEXT, Spinner, VegDot } from '../components/ui';
import { useAddressInUse, usePlaceOrder, useQuote } from '../queries';

const UNAVAILABLE_TEXT = {
  out_of_stock: 'Out of stock: left out of the bill',
  removed: 'No longer on the menu',
  options: 'The options for this item changed. Remove it and add it again',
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
  const [useCredit, setUseCredit] = useState(true); // Momu credit is used unless switched off (S-CART-05)
  // From "Order again": items that could not be added.
  const skipped = (useLocation().state as { skipped?: string[] } | null)?.skipped ?? [];

  // What the server checks: only the items and quantities (prices always come from the server),
  // so a price update in the cart doesn't ask again.
  const itemsKey = cart?.lines.map((l) => `${l.key}:${l.qty}`).join(',');
  const items = cart?.lines.map((l) => ({
    menuItemId: l.menuItemId,
    qty: l.qty,
    options: l.options.map((o) => o.id),
  }));
  const quoteInput = useMemo(
    () =>
      cart
        ? {
            shopId: cart.shopId,
            items: items!,
            addressId: a?.id,
            useCredit,
          }
        : null,
    [cart?.shopId, itemsKey, a?.id, useCredit],
  );
  const quote = useQuote(address.isPending ? null : quoteInput);
  const q = quote.isPlaceholderData ? undefined : quote.data;

  // The server answers line by line in the same order as the cart (each with its options).
  const fresh =
    q && cart && q.lines.length === cart.lines.length
      ? q.lines.map((l, i) => ({ ...l, key: cart.lines[i]!.key }))
      : [];

  // Changed prices are updated, with a notice (S-CART-02).
  useEffect(() => {
    if (!cart || !fresh.length) return;
    const changed = fresh.filter((l) => {
      const mine = cart.lines.find((c) => c.key === l.key);
      return mine && l.unitPaise > 0 && !l.unavailable && mine.pricePaise !== l.unitPaise;
    });
    if (changed.length) {
      setPriceNotice(
        `Price updated: ${changed
          .map((l) => {
            const old = cart.lines.find((c) => c.key === l.key)!.pricePaise;
            return `${l.name} ${money(old)} → ${money(l.unitPaise)}`;
          })
          .join(', ')}`,
      );
      cartActions.refreshPrices(changed);
    }
  }, [q, cart]);

  if (!cart) {
    return (
      <section className="stack">
        <div className="empty big-empty">
          <span className="empty-icon">🛍️</span>
          <h2>Your cart is empty</h2>
          <p>Add something tasty from a shop near you.</p>
          <Link to="/" className="btn primary">
            Find food
          </Link>
        </div>
      </section>
    );
  }

  const placeOrder = () => {
    if (!q || !a) return;
    place.mutate(
      {
        shopId: cart.shopId,
        items: items!,
        addressId: a.id,
        paymentMethod: 'cod',
        idempotencyKey: cart.checkoutKey,
        note: cart.note.trim() || undefined,
        expectedTotalPaise: q.bill.total, // the total shown on this screen
        useCredit,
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

  const lineState = (key: string) => fresh.find((l) => l.key === key)?.unavailable ?? null;
  const placeDisabled = !q || !q.canPlace || !a || place.isPending || quote.isFetching;

  return (
    <section className="stack">
      <Link to={`/shops/${cart.shopId}`} className="page-head">
        <span className="round-btn small" aria-hidden>
          <Icon name="back" />
        </span>
        <FoodArt name={cart.shopName} className="thumb tiny-thumb" />
        <span className="grow">
          <strong className="block">{cart.shopName}</strong>
          <span className="small muted">Your cart</span>
        </span>
      </Link>

      {skipped.length > 0 && (
        <p className="banner amber">Not available now, so left out: {skipped.join(', ')}</p>
      )}
      {priceNotice && <p className="banner amber">{priceNotice}</p>}

      <div className="card list">
        {cart.lines.map((l) => {
          const gone = lineState(l.key);
          return (
            <div key={l.key} className={gone ? 'item-row out' : 'item-row'}>
              <VegDot veg={l.isVeg} />
              <div className="grow">
                <div className="item-name">{l.name}</div>
                {l.options.length > 0 && (
                  <div className="small line-opts">{l.options.map((o) => o.name).join(' · ')}</div>
                )}
                {gone ? (
                  <div className="small out-text">{UNAVAILABLE_TEXT[gone]}</div>
                ) : (
                  <div className="small muted">{money(l.pricePaise)} each</div>
                )}
              </div>
              {gone ? (
                <button
                  type="button"
                  className="btn small"
                  onClick={() => cartActions.remove(l.key)}
                >
                  Remove
                </button>
              ) : (
                <div className="line-end">
                  <Stepper
                    qty={l.qty}
                    label={l.name}
                    onChange={(n) => cartActions.setQty(l.key, n)}
                  />
                  <span className="line-total">{money(l.pricePaise * l.qty)}</span>
                </div>
              )}
            </div>
          );
        })}
        <Link to={`/shops/${cart.shopId}`} className="add-more">
          <Icon name="plus" size={18} /> Add more items
        </Link>
      </div>

      <label className="card note-card">
        <span className="row gap">
          <Icon name="note" />
          <strong>Cooking note for the shop</strong>
          <span className="muted small">(optional)</span>
        </span>
        <textarea
          className="input"
          maxLength={200}
          placeholder="For example: less spicy, no onion"
          value={cart.note}
          onChange={(e) => cartActions.setNote(e.target.value)}
        />
        <span className="small muted counter">{cart.note.length}/200</span>
      </label>

      <div className="card row gap info-row">
        <span className="info-icon">
          <Icon name="pin" />
        </span>
        <div className="grow stack tight">
          {address.isPending ? (
            <Spinner />
          ) : a ? (
            <>
              <strong>Delivering to {LABEL_TEXT[a.label]}</strong>
              <span className="small muted">
                {a.addressLine}
                {a.landmark && ` · Near ${a.landmark}`}
              </span>
            </>
          ) : (
            <>
              <strong>Where should the rider meet you?</strong>
              <span className="small muted">Add the address where you'll meet the rider.</span>
            </>
          )}
        </div>
        <Link
          to={a ? '/addresses?back=/cart' : '/addresses/new?back=/cart'}
          className="btn link small"
        >
          {a ? 'Change' : 'Add'}
        </Link>
      </div>

      {quote.error && <ErrorBox error={quote.error} />}
      {!q && !quote.error && <Spinner />}
      {q && (
        <BillCard
          bill={q.bill}
          tripMeters={q.tripMeters}
          extras={{
            dues: q.bill.dues,
            duesLines: q.bill.duesLines,
            creditUsed: q.bill.creditUsed,
            credit: { balance: q.bill.creditBalance, on: useCredit, onChange: setUseCredit },
          }}
        />
      )}

      <div className="card row gap info-row">
        <span className="info-icon">
          <Icon name="cash" />
        </span>
        <div className="grow stack tight">
          <strong>Cash on delivery</strong>
          <span className="small muted">
            Pay the rider in cash when the food arrives. Paying online comes later.
          </span>
        </div>
        <Icon name="check" className="ok-tick" />
      </div>

      <p className="hint center">
        You can cancel for free until the shop accepts your order. After that, cancelling costs{' '}
        {money(ORDER_RULES.cancelFeeAfterAccept)}.
      </p>

      {q?.problems.map((p) => (
        <p key={p.code} className="banner amber">
          {p.message}
        </p>
      ))}
      {place.error && <p className="error-box">{errorText(place.error)}</p>}

      <div className="checkout-bar">
        <span className="checkout-total">
          <strong>{q ? formatINR(q.bill.total) : '…'}</strong>
          <span className="small">Total to pay</span>
        </span>
        <button
          type="button"
          className="btn primary place-btn"
          disabled={placeDisabled}
          onClick={placeOrder}
        >
          {place.isPending ? 'Placing your order…' : 'Place order'}
          {!place.isPending && <Icon name="right" />}
        </button>
      </div>
    </section>
  );
}
