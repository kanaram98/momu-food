import { Link, useParams } from 'react-router';
import { formatINR } from '@momu/shared';
import { ShopTags, shopClosedText } from '../components/ShopTags';
import { ErrorBox, Spinner, VegDot } from '../components/ui';
import { useAddressInUse, useShop } from '../queries';

/**
 * Shop menu page (doc 01 S-BRW-04): name, state, delivery time and fee, then the menu by
 * category. Out-of-stock items are greyed. Adding to the cart comes in Phase S2.
 */
export function ShopPage() {
  const { id = '' } = useParams();
  const address = useAddressInUse();
  const shop = useShop(id, address.data?.pin, !address.isPending);

  if (shop.isPending) return <Spinner />;
  if (shop.error) return <ErrorBox error={shop.error} />;
  const s = shop.data;
  const closed = shopClosedText(s);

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

      {s.categories.length === 0 && <p className="empty">This shop has no items yet.</p>}

      {s.categories.map((c) => (
        <div key={c.id} className="stack tight">
          <h3>{c.name}</h3>
          <div className="card list">
            {c.items.map((i) => (
              <div key={i.id} className={i.inStock ? 'item-row' : 'item-row out'}>
                <VegDot veg={i.isVeg} />
                <div className="grow">
                  <div className="item-name">{i.name}</div>
                  {i.description && <div className="small muted">{i.description}</div>}
                  <div className="item-price">{formatINR(i.pricePaise).replace('.00', '')}</div>
                </div>
                {!i.inStock && <span className="small out-text">Out of stock</span>}
              </div>
            ))}
          </div>
        </div>
      ))}

      <p className="hint">Ordering comes in the next step. For now you can look at the menu.</p>
    </section>
  );
}
