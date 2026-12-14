import { logout } from '../api';
import { ErrorBox, LABEL_TEXT, Spinner } from '../components/ui';
import { useAddresses, useMe } from '../queries';

/**
 * Account: who is logged in, saved addresses and log out.
 * Adding, editing and deleting addresses on a map (doc 01 S-ADDR-01) comes in Phase S1;
 * the API for it is ready.
 */
export function AccountPage() {
  const me = useMe();
  const addresses = useAddresses();

  return (
    <section className="stack">
      <h2>Account</h2>

      {me.isPending ? (
        <Spinner />
      ) : me.error ? (
        <ErrorBox error={me.error} />
      ) : (
        <div className="card stack">
          <strong>{me.data.name ?? 'New student'}</strong>
          <span className="muted small">{me.data.phone}</span>
        </div>
      )}

      <h3>Saved addresses</h3>
      {addresses.isPending ? (
        <Spinner />
      ) : addresses.error ? (
        <ErrorBox error={addresses.error} />
      ) : addresses.data.length === 0 ? (
        <p className="empty">No saved addresses yet. You will add one at your first order.</p>
      ) : (
        <div className="cards">
          {addresses.data.map((a) => (
            <div key={a.id} className="card stack address-card">
              <div className="row between">
                <span className="pill">{LABEL_TEXT[a.label]}</span>
                {a.isDefault && <span className="pill on">In use</span>}
              </div>
              <strong>{a.addressLine}</strong>
              {a.landmark && <span className="small muted">Near {a.landmark}</span>}
              {a.note && <span className="note">Note for the rider: {a.note}</span>}
            </div>
          ))}
        </div>
      )}

      <button className="btn danger" onClick={() => void logout()}>
        Log out
      </button>
    </section>
  );
}
