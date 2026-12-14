import { Link, useParams } from 'react-router';
import { AddToCart, money } from '../components/cart';
import { ShopTags, shopClosedText } from '../components/ShopTags';
import { ErrorBox, Spinner, Switch, VegDot } from '../components/ui';
import { useVegOnly } from '../prefs';
import { useAddressInUse, useShop } from '../queries';

/**
 * Shop menu page (doc 01 S-BRW-04): name, state, delivery time and fee, then the menu by
 * category. Out-of-stock items are greyed. With Veg only on (S-BRW-03), non-veg dishes are
 * hidden. In-stock items have Add / − + while the shop takes orders (S-CART-01).
 */
export function ShopPage() {
  const { id = '' } = useParams();
  const address = useAddressInUse();
  const shop = useShop(id, address.data?.pin, !address.isPending);
  const [vegOnly, setVegOnly] = useVegOnly();

  if (shop.isPending) return <Spinner />;
  if (shop.error) return <ErrorBox error={shop.error} />;
  const s = shop.data;
  const closed = shopClosedText(s);
  const hasNonVeg = s.categories.some((c) => c.items.some((i) => !i.isVeg));
  const categories = vegOnly
    ? s.categories.map((c) => ({ ...c, items: c.items.filter((i) => i.isVeg) })).filter((c) => c.items.length > 0)
    : s.categories;

  return (
    <section className="stack">
      <Link to="/" className="back">
        ← All shops
      </Link>

      <div className="card stack">
        <h2>{s.name}</h2>
        <span className="small muted">{s.addressText}</span>
        <ShopTags shop={s} />
        {closed && <p className="banner amber">{closed}. You can look at the menu, but can't order now.</p>}
        {!closed && s.busy && <p className="small muted">This shop is busy, so delivery takes a little longer.</p>}
      </div>

      {hasNonVeg && (
        <label className="row gap veg-switch">
          <Switch label="Veg only" on={vegOnly} onChange={setVegOnly} />
          <span>Veg only</span>
        </label>
      )}

      {categories.length === 0 && (
        <p className="empty">{s.categories.length === 0 ? 'This shop has no items yet.' : 'No veg items here.'}</p>
      )}

      {categories.map((c) => (
        <div key={c.id} className="stack tight">
          <h3>{c.name}</h3>
          <div className="card list">
            {c.items.map((i) => (
              <div key={i.id} className={i.inStock ? 'item-row' : 'item-row out'}>
                <VegDot veg={i.isVeg} />
                <div className="grow">
                  <div className="item-name">{i.name}</div>
                  {i.description && <div className="small muted">{i.description}</div>}
                  <div className="item-price">{money(i.pricePaise)}</div>
                </div>
                {!i.inStock ? (
                  <span className="small out-text">Out of stock</span>
                ) : (
                  s.canOrder && <AddToCart shop={s} item={i} />
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
