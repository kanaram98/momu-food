import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { DRAFT_SETTINGS, formatINR, type Bill } from '@momu/shared';
import {
  cartActions,
  cartSummary,
  itemQty,
  MAX_QTY,
  useCart,
  type CartOption,
  type ItemRef,
  type ShopRef,
} from '../cart';
import { OptionsSheet } from './OptionsSheet';
import { Icon } from './icons';

/** ₹120 instead of ₹120.00; paise only when there are any. */
export const money = (p: number) => formatINR(p).replace('.00', '');

/** [−] 2 [+] */
export function Stepper({
  qty,
  onChange,
  label,
}: {
  qty: number;
  onChange: (q: number) => void;
  label: string;
}) {
  return (
    <div className="stepper" role="group" aria-label={`Quantity of ${label}`}>
      <button type="button" onClick={() => onChange(qty - 1)} aria-label={`One less ${label}`}>
        −
      </button>
      <span aria-live="polite">{qty}</span>
      <button
        type="button"
        onClick={() => onChange(qty + 1)}
        disabled={qty >= MAX_QTY}
        aria-label={`One more ${label}`}
      >
        +
      </button>
    </div>
  );
}

/**
 * "Add" on a menu item, or the stepper once it is in the cart. Items with options (Half / Full,
 * add-ons) open the options sheet first (S-BRW-05). Adding from another shop asks first (S-CART-01).
 */
export function AddToCart({ shop, item }: { shop: ShopRef; item: ItemRef }) {
  const cart = useCart();
  const [asking, setAsking] = useState<{ options: CartOption[]; qty: number } | null>(null);
  const [choosing, setChoosing] = useState(false);
  const mine = cart?.shopId === shop.id ? cart.lines.filter((l) => l.menuItemId === item.id) : [];
  const qty = itemQty(cart?.shopId === shop.id ? cart : null, item.id);
  const hasOptions = (item.optionGroups?.length ?? 0) > 0;
  const last = mine[mine.length - 1];

  const put = (options: CartOption[], n: number) => {
    if (!cartActions.add(shop, item, options, n)) setAsking({ options, qty: n });
    setChoosing(false);
  };

  return (
    <>
      {qty > 0 && last ? (
        <Stepper
          qty={qty}
          label={item.name}
          onChange={(q) => {
            if (q > qty) {
              if (hasOptions) setChoosing(true);
              else cartActions.setQty(last.key, last.qty + 1);
            } else cartActions.setQty(last.key, last.qty - 1); // the line added last
          }}
        />
      ) : (
        <button
          type="button"
          className="add-btn"
          onClick={() => (hasOptions ? setChoosing(true) : put([], 1))}
        >
          ADD
          <Icon name="plus" size={14} />
        </button>
      )}
      {hasOptions && <span className="customisable">Customisable</span>}
      {choosing && item.optionGroups && (
        <OptionsSheet
          item={{ ...item, optionGroups: item.optionGroups }}
          start={last?.options.map((o) => o.id)}
          onAdd={put}
          onClose={() => setChoosing(false)}
        />
      )}
      {asking && cart && (
        <ConfirmDialog
          title="Start a new cart?"
          text={`Your cart has items from ${cart.shopName}. Start a new cart with ${shop.name}?`}
          keepText="Keep current cart"
          goText="Start new cart"
          onKeep={() => setAsking(null)}
          onGo={() => {
            cartActions.startNew(shop, item, asking.options, asking.qty);
            setAsking(null);
          }}
        />
      )}
    </>
  );
}

export function ConfirmDialog(props: {
  title: string;
  text: string;
  keepText: string;
  goText: string;
  onKeep: () => void;
  onGo: () => void;
  danger?: boolean;
}) {
  return createPortal(
    <div className="overlay" role="presentation" onClick={props.onKeep}>
      <div
        className="dialog stack"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="dialog-title">{props.title}</h3>
        <p>{props.text}</p>
        <div className="row gap end">
          <button type="button" className="btn" onClick={props.onKeep} autoFocus>
            {props.keepText}
          </button>
          <button
            type="button"
            className={props.danger ? 'btn danger' : 'btn primary'}
            onClick={props.onGo}
          >
            {props.goText}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Bar above the tabs while the cart has items: "2 items · ₹240 · View cart". */
export function CartBar() {
  const cart = useCart();
  const { count, paise } = cartSummary(cart);
  if (!cart) return null;
  return (
    <Link to="/cart" className="cart-bar">
      <span className="cart-bar-icon">
        <Icon name="bag" size={22} />
      </span>
      <span className="grow">
        {count} {count === 1 ? 'item' : 'items'} added · {money(paise)}
        <span className="cart-bar-shop">from {cart.shopName}</span>
      </span>
      <span className="cart-bar-go">
        View cart <Icon name="right" size={18} />
      </span>
    </Link>
  );
}

/**
 * The bill, line by line (doc 01 S-CART-03). Tapping a line explains it. Credit, dues and
 * round-off come with later phases.
 */
export function BillCard({ bill, tripMeters }: { bill: Bill; tripMeters?: number | null }) {
  const s = DRAFT_SETTINGS;
  const km =
    tripMeters != null ? ` This order travels about ${(tripMeters / 1000).toFixed(1)} km.` : '';
  const lines: { label: string; paise: number; why: string; hide?: boolean }[] = [
    { label: 'Item total', paise: bill.food, why: 'The shop’s menu prices × quantity.' },
    {
      label: 'Packaging',
      paise: bill.packaging,
      why: 'Set by the shop for boxes and bags, once per order.',
      hide: bill.packaging === 0,
    },
    {
      label: `GST on food (${s.foodGstPercent}%)`,
      paise: bill.foodGst,
      why: `Government tax: ${s.foodGstPercent}% of the item total and packaging.`,
    },
    {
      label: 'Delivery fee',
      paise: bill.deliveryFee,
      why: `For bringing the food to your pin.${km} The fee is the same for every order for now.`,
    },
    {
      label: `GST on delivery (${s.serviceGstPercent}%)`,
      paise: bill.deliveryGst,
      why: `Government tax: ${s.serviceGstPercent}% of the delivery fee.`,
    },
    {
      label: 'Platform fee',
      paise: bill.platformFee,
      why: 'Keeps the Momu app and support running.',
    },
    {
      label: `GST on platform fee (${s.serviceGstPercent}%)`,
      paise: bill.platformGst,
      why: `Government tax: ${s.serviceGstPercent}% of the platform fee.`,
    },
  ];
  return (
    <div className="card bill">
      <h3 className="card-title">Bill details</h3>
      {lines
        .filter((l) => !l.hide)
        .map((l) => (
          <details key={l.label} className="bill-line">
            <summary>
              <span>{l.label}</span>
              <span>{formatINR(l.paise)}</span>
            </summary>
            <p className="small muted">{l.why}</p>
          </details>
        ))}
      <div className="bill-total">
        <span>To pay</span>
        <span>{formatINR(bill.total)}</span>
      </div>
    </div>
  );
}
