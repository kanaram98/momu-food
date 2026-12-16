import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { formatEstimate, SEARCH_MIN_LETTERS } from '@momu/shared';
import { money } from '../components/cart';
import { FoodArt } from '../components/FoodArt';
import { menuPhotos, shopCover } from '../components/foodPhotos';
import { Icon } from '../components/icons';
import { ShopTags, shopClosedText } from '../components/ShopTags';
import { ErrorBox, VegDot } from '../components/ui';
import { useRecentSearches, useVegOnly } from '../prefs';
import { useAddressInUse, useProfile, useSearch, useShops } from '../queries';
import type { SearchResult, ShopListItem } from '../types';

/** "Fast delivery" chip: shops whose estimate ends within this many minutes. */
const FAST_MIN = 30;

/**
 * Home (doc 01 S-BRW-01, 02, 03): search box, food circles (categories), filter chips and the
 * shops that deliver to the address in use. Open shops first, fastest first; closed ones greyed last.
 */
export function HomePage() {
  const profile = useProfile();
  const address = useAddressInUse();
  const pin = address.data?.pin ?? null;
  // Wait for the address first, so the list is worked out for the right place.
  const shops = useShops(pin, !address.isPending);
  const [vegOnly, setVegOnly] = useVegOnly();
  const [fastOnly, setFastOnly] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [text, setText] = useState('');
  const query = useDebounced(text.trim(), 300);
  const searching = query.length >= SEARCH_MIN_LETTERS;
  const name = profile.data?.name?.split(' ')[0];

  // Food circles: categories found in the most shops first (shown after the veg filter).
  const visibleShops = useMemo(() => (shops.data ?? []).filter((s) => !vegOnly || s.hasVeg), [shops.data, vegOnly]);
  const chips = useMemo(() => topCategories(visibleShops), [visibleShops]);
  // Food circles take photos that no shop card shows, and never the same one twice.
  const chipPhotos = useMemo(
    () => menuPhotos(chips.map((c) => ({ name: c })), visibleShops.map((s) => shopCover(s.name, s.categories))),
    [chips, visibleShops],
  );
  // A chosen category that is no longer shown (e.g. after Veg only) stops filtering.
  const activeCategory = category && chips.includes(category) ? category : null;
  const hasTimes = visibleShops.some((s) => s.delivery);
  const listed = visibleShops
    .filter((s) => !activeCategory || s.categories.includes(activeCategory))
    .filter((s) => !fastOnly || (s.delivery && s.delivery.maxMin <= FAST_MIN));
  const openCount = listed.filter((s) => !shopClosedText(s)).length;

  return (
    <section className="stack home">
      <div className="home-hero">
        <p className="hello">{name ? `Hungry, ${name}?` : 'Hungry?'}</p>
        <h2>Good food from shops near you</h2>
        <form
          className="search"
          role="search"
          onSubmit={(e) => e.preventDefault() /* results appear while typing */}
        >
          <Icon name="search" size={20} className="search-icon" />
          <input
            type="search"
            placeholder="Search for momos, thali, chai…"
            aria-label="Search shops or dishes"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={50}
          />
          {text && (
            <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setText('')}>
              <Icon name="x" size={18} />
            </button>
          )}
        </form>
      </div>

      {!address.isPending && !address.data && (
        <Link to="/addresses/new?back=/" className="banner amber link-banner row gap">
          <Icon name="pin" />
          <span className="grow">Add a delivery address to see delivery times for your place</span>
          <Icon name="right" />
        </Link>
      )}

      <div className="chips filters" aria-label="Filters">
        <button
          type="button"
          className={vegOnly ? 'chip veg on' : 'chip veg'}
          aria-pressed={vegOnly}
          onClick={() => setVegOnly(!vegOnly)}
        >
          <VegDot veg /> Veg only
          {vegOnly && <Icon name="x" size={14} />}
        </button>
        {hasTimes && (
          <button
            type="button"
            className={fastOnly ? 'chip on' : 'chip'}
            aria-pressed={fastOnly}
            onClick={() => setFastOnly(!fastOnly)}
          >
            <Icon name="bike" size={16} /> Under {FAST_MIN} min
            {fastOnly && <Icon name="x" size={14} />}
          </button>
        )}
      </div>

      {searching ? (
        <SearchResults query={query} vegOnly={vegOnly} pin={pin} enabled={!address.isPending} />
      ) : (
        <>
          {text.trim().length === 0 && <RecentSearches onPick={setText} />}

          {chips.length > 1 && (
            <div className="stack tight">
              <h3 className="section-title">What's on your mind?</h3>
              <div className="circles" aria-label="Categories">
                {chips.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={c === activeCategory ? 'circle on' : 'circle'}
                    aria-pressed={c === activeCategory}
                    onClick={() => setCategory(c === activeCategory ? null : c)}
                  >
                    <FoodArt name={c} className="circle-art" letter={false} photoSrc={chipPhotos.get(c)} />
                    <span>{c}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {shops.isPending ? (
            <ShopSkeletons />
          ) : shops.error ? (
            <ErrorBox error={shops.error} />
          ) : listed.length === 0 ? (
            <div className="empty">
              <span className="empty-icon">🍽️</span>
              {shops.data.length === 0
                ? 'No shops deliver to this address yet.'
                : 'No shops match. Try turning off a filter.'}
            </div>
          ) : (
            <>
              <h3 className="section-title">
                {openCount} {openCount === 1 ? 'shop' : 'shops'} open
                {activeCategory ? ` for ${activeCategory}` : ' near you'}
              </h3>
              <div className="shop-grid">
                {listed.map((s) => (
                  <ShopCardBig key={s.id} shop={s} />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

/** Big card: picture on top (with badges), then name, food types and time. */
function ShopCardBig({ shop: s }: { shop: ShopListItem }) {
  const closed = shopClosedText(s);
  return (
    <Link to={`/shops/${s.id}`} className={closed ? 'shop-card closed' : 'shop-card'}>
      <div className="shop-cover">
        <FoodArt name={s.name} hint={s.categories} className="cover-art" photoSrc={shopCover(s.name, s.categories)} />
        {s.vegOnly && (
          <span className="cover-badge veg">
            <Icon name="leaf" size={13} /> Pure veg
          </span>
        )}
        {closed && <span className="cover-closed">{closed}</span>}
        {!closed && s.delivery && (
          <span className="cover-time">
            <Icon name="clock" size={13} /> {formatEstimate(s.delivery)}
          </span>
        )}
      </div>
      <div className="shop-body">
        <strong className="shop-name">{s.name}</strong>
        {s.categories.length > 0 && <span className="shop-cats">{s.categories.slice(0, 4).join(' · ')}</span>}
        <ShopTags shop={s} />
      </div>
    </Link>
  );
}

/** Small row card, used in search results. */
function ShopRowSmall({ shop: s }: { shop: ShopListItem }) {
  const closed = shopClosedText(s);
  return (
    <Link to={`/shops/${s.id}`} className={closed ? 'card shop-row closed' : 'card shop-row'}>
      <FoodArt name={s.name} hint={s.categories} className="thumb" photoSrc={shopCover(s.name, s.categories)} />
      <div className="stack tight grow">
        <strong>{s.name}</strong>
        <span className="small muted ellipsis">{s.addressText}</span>
        {closed ? <span className="small closed-text">{closed}</span> : <ShopTags shop={s} />}
      </div>
    </Link>
  );
}

/** Grey shapes while the shops load. */
function ShopSkeletons() {
  return (
    <div className="shop-grid" aria-label="Loading">
      {[0, 1, 2].map((i) => (
        <div key={i} className="shop-card skeleton">
          <div className="shop-cover" />
          <div className="shop-body">
            <span className="sk-line w60" />
            <span className="sk-line w40" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** S-BRW-02: results grouped as Shops, then Dishes with their shop. */
function SearchResults({
  query,
  vegOnly,
  pin,
  enabled,
}: {
  query: string;
  vegOnly: boolean;
  pin: { lat: number; lng: number } | null;
  enabled: boolean;
}) {
  const search = useSearch(query, pin, enabled);
  const recent = useRecentSearches();

  if (search.isPending) return <ShopSkeletons />;
  if (search.error) return <ErrorBox error={search.error} />;
  const { shops, dishes } = filterVeg(search.data, vegOnly);
  const remember = () => recent.add(query); // a search is kept once a result is opened
  const photos = menuPhotos(dishes.map((d) => ({ name: d.name, veg: d.isVeg }))); // no photo twice

  if (shops.length === 0 && dishes.length === 0) {
    return (
      <div className="empty">
        <span className="empty-icon">🔍</span>
        Nothing found for “{query}”.
      </div>
    );
  }
  return (
    <div className="stack">
      {shops.length > 0 && (
        <>
          <h3 className="section-title">Shops</h3>
          <div className="cards" onClick={remember}>
            {shops.map((s) => (
              <ShopRowSmall key={s.id} shop={s} />
            ))}
          </div>
        </>
      )}
      {dishes.length > 0 && (
        <>
          <h3 className="section-title">Dishes</h3>
          <div className="card list" onClick={remember}>
            {dishes.map((d) => (
              <Link
                key={d.id}
                to={`/shops/${d.shop.id}`}
                className={d.inStock && d.shop.canOrder ? 'item-row' : 'item-row out'}
              >
                <FoodArt name={d.name} className="thumb small-thumb" letter={false} photoSrc={photos.get(d.name)} />
                <div className="grow">
                  <div className="row gap">
                    <VegDot veg={d.isVeg} />
                    <span className="item-name">{d.name}</span>
                  </div>
                  <div className="small muted">
                    {d.shop.name}
                    {d.shop.delivery && ` · ${formatEstimate(d.shop.delivery)}`}
                  </div>
                  <div className="item-price">{money(d.pricePaise)}</div>
                </div>
                {!d.inStock ? (
                  <span className="small out-text">Out of stock</span>
                ) : !d.shop.canOrder ? (
                  <span className="small out-text">Shop closed</span>
                ) : (
                  <Icon name="right" className="muted" />
                )}
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** S-BRW-02: the last 10 searches, kept on the phone, with "Clear". */
function RecentSearches({ onPick }: { onPick: (q: string) => void }) {
  const recent = useRecentSearches();
  if (recent.list.length === 0) return null;
  return (
    <div className="stack tight">
      <div className="row between">
        <span className="small muted">Recent searches</span>
        <button type="button" className="btn link small" onClick={recent.clear}>
          Clear
        </button>
      </div>
      <div className="chips">
        {recent.list.map((q) => (
          <button key={q} type="button" className="chip" onClick={() => onPick(q)}>
            <Icon name="clock" size={14} /> {q}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- helpers ----------

/** Veg only: hide non-veg dishes and shops with no veg item. */
function filterVeg(r: SearchResult, vegOnly: boolean): SearchResult {
  return vegOnly ? { shops: r.shops.filter((s) => s.hasVeg), dishes: r.dishes.filter((d) => d.isVeg) } : r;
}

/** Category names found in the most shops first, then by name; at most 12. */
function topCategories(shops: ShopListItem[]): string[] {
  const count = new Map<string, number>();
  for (const s of shops) for (const c of new Set(s.categories)) count.set(c, (count.get(c) ?? 0) + 1);
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 12)
    .map(([c]) => c);
}

/** The value, once it has stopped changing for `ms` (so we don't search on every key). */
function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
