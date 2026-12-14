import { Link } from 'react-router';
import { ShopTags, shopClosedText } from '../components/ShopTags';
import { ErrorBox, Spinner } from '../components/ui';
import { useAddressInUse, useMe, useShops } from '../queries';

/**
 * Home: shops that deliver to the address in use (doc 01 S-BRW-01).
 * Open shops first, fastest first; closed shops greyed at the bottom.
 * Search and filters (S-BRW-02, 03) come next.
 */
export function HomePage() {
  const me = useMe();
  const address = useAddressInUse();
  const pin = address.data?.pin ?? null;
  // Wait for the address first, so the list is worked out for the right place.
  const shops = useShops(pin, !address.isPending);
  const name = me.data?.name;

  return (
    <section className="stack">
      <h2>{name ? `Hi ${name.split(' ')[0]}` : 'Hi there'}</h2>

      {!address.isPending && !address.data && (
        <p className="banner amber">Add a delivery address to see delivery times for your place.</p>
      )}

      {shops.isPending ? (
        <Spinner />
      ) : shops.error ? (
        <ErrorBox error={shops.error} />
      ) : shops.data.length === 0 ? (
        <p className="empty">No shops deliver to this address yet.</p>
      ) : (
        <div className="cards">
          {shops.data.map((s) => {
            const closed = shopClosedText(s);
            return (
              <Link key={s.id} to={`/shops/${s.id}`} className={closed ? 'card shop-card closed' : 'card shop-card'}>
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
          })}
        </div>
      )}
    </section>
  );
}
