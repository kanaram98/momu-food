import { Link, useNavigate, useSearchParams } from 'react-router';
import { MAX_ADDRESSES } from '@momu/shared';
import { errorText } from '../api';
import { backPath, ErrorBox, LABEL_TEXT, Spinner } from '../components/ui';
import { useAddresses, useDeleteAddress, useSetDefaultAddress } from '../queries';

/**
 * My addresses (doc 01 S-ADDR-01, 02): opened by tapping "Deliver to" at the top. Switch the
 * address in use, add, edit or delete. An address used by an order on the way can't be deleted.
 * Opened from the cart with ?back=/cart, choosing an address goes back there.
 */
export function AddressesPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const back = backPath(params.get('back'), '/');
  const addresses = useAddresses();
  const use = useSetDefaultAddress();
  const remove = useDeleteAddress();
  const busy = use.isPending || remove.isPending;

  if (addresses.isPending) return <Spinner />;
  if (addresses.error) return <ErrorBox error={addresses.error} />;
  const list = addresses.data;
  const full = list.length >= MAX_ADDRESSES;

  return (
    <section className="stack">
      {back !== '/' && (
        <Link to={back} className="back">
          ← Back
        </Link>
      )}
      <h2>My addresses</h2>
      <p className="hint">Shops, delivery times and fees are worked out for the address in use.</p>

      {(use.error || remove.error) && <p className="error-box">{errorText(use.error ?? remove.error)}</p>}

      {list.length === 0 ? (
        <p className="empty">No saved addresses yet.</p>
      ) : (
        <div className="cards">
          {list.map((a) => (
            <div key={a.id} className={a.isDefault ? 'card stack address-card in-use' : 'card stack address-card'}>
              <div className="row between">
                <span className="pill">{LABEL_TEXT[a.label]}</span>
                {a.isDefault ? <span className="pill on">In use</span> : null}
              </div>
              <strong>{a.addressLine}</strong>
              {a.landmark && <span className="small muted">Near {a.landmark}</span>}
              {a.note && <span className="note">Note for the rider: {a.note}</span>}
              <div className="row gap wrap">
                {!a.isDefault && (
                  <button
                    type="button"
                    className="btn small primary"
                    disabled={busy}
                    onClick={() => use.mutate(a.id, { onSuccess: () => navigate(back) })}
                  >
                    Deliver here
                  </button>
                )}
                <Link to={`/addresses/${a.id}`} className="btn small">
                  Edit
                </Link>
                <button
                  type="button"
                  className="btn small danger"
                  disabled={busy || a.inUse}
                  title={a.inUse ? 'An order on the way uses this address' : undefined}
                  onClick={() => {
                    if (window.confirm(`Delete "${a.addressLine}"?`)) remove.mutate(a.id);
                  }}
                >
                  Delete
                </button>
              </div>
              {a.inUse && <span className="hint">An order on the way uses this address.</span>}
            </div>
          ))}
        </div>
      )}

      {full ? (
        <p className="hint">You have {MAX_ADDRESSES} addresses, the most you can save. Delete one to add another.</p>
      ) : (
        <Link to={back === '/' ? '/addresses/new' : `/addresses/new?back=${encodeURIComponent(back)}`} className="btn primary">
          + Add an address
        </Link>
      )}
    </section>
  );
}
