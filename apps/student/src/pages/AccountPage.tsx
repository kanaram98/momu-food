import { useState } from 'react';
import { logout } from '../api';
import { ProfileForm } from '../components/ProfileForm';
import { ErrorBox, LABEL_TEXT, Spinner } from '../components/ui';
import { useAddresses, useProfile, useUpdateProfile } from '../queries';

/**
 * Account: profile (edit name, second phone, language: doc 01 S-AUTH-04), saved addresses
 * and log out. Adding and editing addresses on a map (S-ADDR-01) comes in the next step.
 */
export function AccountPage() {
  const profile = useProfile();
  const update = useUpdateProfile();
  const addresses = useAddresses();
  const [editing, setEditing] = useState(false);

  return (
    <section className="stack">
      <h2>Account</h2>

      {profile.isPending ? (
        <Spinner />
      ) : profile.error ? (
        <ErrorBox error={profile.error} />
      ) : editing ? (
        <div className="card stack">
          <div className="row between">
            <strong>Edit profile</strong>
            <button type="button" className="btn link" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
          <ProfileForm
            initial={profile.data}
            submitLabel="Save"
            busy={update.isPending}
            error={update.error}
            onSubmit={(v) => update.mutate(v, { onSuccess: () => setEditing(false) })}
          />
          <p className="hint">
            Your login number {profile.data.phone} can't be changed here. Call Momu support to change it.
          </p>
        </div>
      ) : (
        <div className="card stack tight">
          <div className="row between">
            <strong>{profile.data.name}</strong>
            <button
              type="button"
              className="btn link"
              onClick={() => {
                update.reset();
                setEditing(true);
              }}
            >
              Edit
            </button>
          </div>
          <span className="muted small">{profile.data.phone}</span>
          {profile.data.secondPhone && <span className="muted small">Second phone: {profile.data.secondPhone}</span>}
          <span className="muted small">Language: {profile.data.language === 'hi' ? 'हिन्दी' : 'English'}</span>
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
