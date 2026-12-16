import { Link, useParams } from 'react-router';
import { AddToCart, money } from '../components/cart';
import { FoodArt, gradientFor } from '../components/FoodArt';
import { menuPhotos, shopCover } from '../components/foodPhotos';
import { Icon } from '../components/icons';
import { MenuButton, sectionId } from '../components/MenuButton';
import { ShopTags, shopClosedText } from '../components/ShopTags';
import { ErrorBox, Spinner, VegDot } from '../components/ui';
import { useCart } from '../cart';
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
  const cart = useCart();

  if (shop.isPending) return <Spinner />;
  if (shop.error) return <ErrorBox error={shop.error} />;
  const s = shop.data;
  const closed = shopClosedText(s);
  const hasNonVeg = s.categories.some((c) => c.items.some((i) => !i.isVeg));
  const categories = vegOnly
    ? s.categories.map((c) => ({ ...c, items: c.items.filter((i) => i.isVeg) })).filter((c) => c.items.length > 0)
    : s.categories;
  const catNames = s.categories.map((c) => c.name);
  // One photo per dish, never the same photo for two dishes nor the shop's own picture (worked
  // out on the whole menu, so the Veg only switch doesn't change them).
  const cover = shopCover(s.name, catNames);
  const photos = menuPhotos(
    s.categories.flatMap((c) => c.items.map((i) => ({ name: i.name, hints: [c.name], veg: i.isVeg }))),
    [cover],
  );

  return (
    <section className="stack shop-page">
      <div className={cover ? 'shop-hero has-photo' : 'shop-hero'} style={{ background: gradientFor(s.name) }}>
        <FoodArt name={s.name} hint={catNames} className="cover-art" letter={false} photoSrc={cover} />
        <Link to="/" className="round-btn" aria-label="All shops">
          <Icon name="back" />
        </Link>
      </div>

      <div className="card shop-info">
        <div className="row gap">
          <FoodArt name={s.name} hint={catNames} className="thumb" photoSrc={cover} />
          <div className="grow stack tight">
            <h2>{s.name}</h2>
            {catNames.length > 0 && <span className="shop-cats">{catNames.slice(0, 4).join(' · ')}</span>}
          </div>
          {s.vegOnly && (
            <span className="cover-badge veg static">
              <Icon name="leaf" size={13} /> Pure veg
            </span>
          )}
        </div>
        <span className="row gap small muted">
          <Icon name="pin" size={16} /> <span className="ellipsis">{s.addressText}</span>
        </span>
        <div className="divider" />
        <ShopTags shop={s} />
        {closed && (
          <p className="banner amber row gap">
            <Icon name="lock" /> {closed}. You can look at the menu, but can't order now.
          </p>
        )}
        {!closed && s.busy && <p className="small muted">This shop is busy, so delivery takes a little longer.</p>}
      </div>

      <div className="menu-bar">
        {hasNonVeg && (
          <button
            type="button"
            className={vegOnly ? 'chip veg on' : 'chip veg'}
            aria-pressed={vegOnly}
            onClick={() => setVegOnly(!vegOnly)}
          >
            <VegDot veg /> Veg only
          </button>
        )}
        {categories.length > 1 && (
          <div className="chips" aria-label="Jump to a menu section">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                className="chip"
                onClick={() => document.getElementById(sectionId(c.id))?.scrollIntoView({ behavior: 'smooth' })}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {categories.length === 0 && (
        <div className="empty">
          <span className="empty-icon">🍽️</span>
          {s.categories.length === 0 ? 'This shop has no items yet.' : 'No veg items here.'}
        </div>
      )}

      {categories.map((c) => (
        <div key={c.id} id={sectionId(c.id)} className="menu-section">
          <h3 className="section-title">
            {c.name} <span className="muted count">({c.items.length})</span>
          </h3>
          <div className="menu-list">
            {c.items.map((i) => (
              <div key={i.id} className={i.inStock ? 'dish' : 'dish out'}>
                <div className="dish-text">
                  <VegDot veg={i.isVeg} />
                  <div className="item-name">{i.name}</div>
                  <div className="item-price">{money(i.pricePaise)}</div>
                  {i.description && <p className="dish-desc">{i.description}</p>}
                </div>
                <div className="dish-side">
                  <FoodArt name={i.name} className="dish-art" letter={false} photoSrc={photos.get(i.name)} />
                  <div className="dish-add">
                    {!i.inStock ? (
                      <span className="sold-out">Sold out</span>
                    ) : s.canOrder ? (
                      <AddToCart shop={s} item={i} />
                    ) : (
                      <span className="sold-out">Closed</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      <p className="hint photo-note">
        Photos are samples for illustration, not this shop's own food.
      </p>

      {/* Bottom right: jump to a menu section. Sits above the cart bar when the cart has items. */}
      <MenuButton sections={categories.map((c) => ({ id: c.id, name: c.name, count: c.items.length }))} lifted={!!cart} />
    </section>
  );
}
