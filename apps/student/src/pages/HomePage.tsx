import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { formatEstimate, formatINR, SEARCH_MIN_LETTERS } from '@momu/shared';
import { ShopTags, shopClosedText } from '../components/ShopTags';
import { ErrorBox, Spinner, Switch, VegDot } from '../components/ui';
import { useRecentSearches, useVegOnly } from '../prefs';
import { useAddressInUse, useProfile, useSearch, useShops } from '../queries';
import type { SearchResult, ShopListItem } from '../types';

/**
 * Home (doc 01 S-BRW-01, 02, 03): search box, veg-only switch, category chips and the shops
 * that deliver to the address in use. Open shops first, fastest first; closed ones greyed last.
 */
export function HomePage() {
  const profile = useProfile();
  const address = useAddressInUse();
  const pin = address.data?.pin ?? null;
  // Wait for the address first, so the list is worked out for the right place.
  const shops = useShops(pin, !address.isPending);
  const [vegOnly, setVegOnly] = useVegOnly();
  const [category, setCategory] = useState<string | null>(null);
  const [text, setText] = useState('');
  const query = useDebounced(text.trim(), 300);
  const searching = query.length >= SEARCH_MIN_LETTERS;
  const name = profile.data?.name;

  // Chips: categories found in the most shops first (shown after the veg filter).
  const visibleShops = useMemo(() => (shops.data ?? []).filter((s) => !vegOnly || s.hasVeg), [shops.data, vegOnly]);
  const chips = useMemo(() => topCategories(visibleShops), [visibleShops]);
  // A chosen category that is no longer shown (e.g. after Veg only) stops filtering.
  const activeCategory = category && chips.includes(category) ? category : null;
  const listed = activeCategory ? visibleShops.filter((s) => s.categories.includes(activeCategory)) : visibleShops;

  return (
    <section className="stack">
      <h2>{name ? `Hi ${name.split(' ')[0]}` : 'Hi there'}</h2>

      <form
        className="search"
        role="search"
        onSubmit={(e) => e.preventDefault() /* results appear while typing */}
      >
        <input
          className="input"
          type="search"
          placeholder="Search shops or dishes"
          aria-label="Search shops or dishes"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={50}
        />
      </form>

      <div className="row between">
        <label className="row gap veg-switch">
          <Switch label="Veg only" on={vegOnly} onChange={setVegOnly} />
          <span>Veg only</span>
        </label>
      </div>

      {!address.isPending && !address.data && (
        <Link to="/addresses/new?back=/" className="banner amber link-banner">
          Add a delivery address to see delivery times for your place →
        </Link>
      )}

      {searching ? (
        <SearchResults query={query} vegOnly={vegOnly} pin={pin} enabled={!address.isPending} />
      ) : (
        <>
          {text.trim().length === 0 && <RecentSearches onPick={setText} />}

          {chips.length > 1 && (
            <div className="chips" aria-label="Categories">
              {chips.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={c === activeCategory ? 'chip on' : 'chip'}
                  aria-pressed={c === activeCategory}
                  onClick={() => setCategory(c === activeCategory ? null : c)}
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          {shops.isPending ? (
            <Spinner />
          ) : shops.error ? (
            <ErrorBox error={shops.error} />
          ) : listed.length === 0 ? (
            <p className="empty">
              {shops.data.length === 0
                ? 'No shops deliver to this address yet.'
                : 'No shops match. Try turning off a filter.'}
            </p>
          ) : (
            <div className="cards">
              {listed.map((s) => (
                <ShopRow key={s.id} shop={s} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function ShopRow({ shop: s }: { shop: ShopListItem }) {
  const closed = shopClosedText(s);
  return (
    <Link to={`/shops/${s.id}`} className={closed ? 'card shop-card closed' : 'card shop-card'}>
      <div className="shop-photo" aria-hidden>
        {s.name.charAt(0)}
      </div>
      <div className="stack tight grow">
        <strong>{s.name}</strong>
        <span className="small muted">{s.addressText}</span>
        {closed ? <span className="small closed-text">{closed}</span> : <ShopTags shop={s} />}
      </div>
    </Link>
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

  if (search.isPending) return <Spinner />;
  if (search.error) return <ErrorBox error={search.error} />;
  const { shops, dishes } = filterVeg(search.data, vegOnly);
  const remember = () => recent.add(query); // a search is kept once a result is opened

  if (shops.length === 0 && dishes.length === 0) {
    return <p className="empty">Nothing found for “{query}”.</p>;
  }
  return (
    <div className="stack">
      {shops.length > 0 && (
        <>
          <h3>Shops</h3>
          <div className="cards" onClick={remember}>
            {shops.map((s) => (
              <ShopRow key={s.id} shop={s} />
            ))}
          </div>
        </>
      )}
      {dishes.length > 0 && (
        <>
          <h3>Dishes</h3>
          <div className="card list" onClick={remember}>
            {dishes.map((d) => (
              <Link
                key={d.id}
                to={`/shops/${d.shop.id}`}
                className={d.inStock && d.shop.canOrder ? 'item-row' : 'item-row out'}
              >
                <VegDot veg={d.isVeg} />
                <div className="grow">
                  <div className="item-name">{d.name}</div>
                  <div className="small muted">
                    {d.shop.name}
                    {d.shop.delivery && ` · ${formatEstimate(d.shop.delivery)}`}
                  </div>
                  <div className="item-price">{formatINR(d.pricePaise).replace('.00', '')}</div>
                </div>
                {!d.inStock ? (
                  <span className="small out-text">Out of stock</span>
                ) : (
                  !d.shop.canOrder && <span className="small out-text">Shop closed</span>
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
            {q}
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
