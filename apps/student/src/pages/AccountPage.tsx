import { useState } from 'react';
import { Link } from 'react-router';
import { logout } from '../api';
import { ProfileForm } from '../components/ProfileForm';
import { ErrorBox, Spinner } from '../components/ui';
import { useAddresses, useProfile, useUpdateProfile } from '../queries';

/**
 * Account: profile (edit name, second phone, language: doc 01 S-AUTH-04), a link to the saved
 * addresses, and log out.
 */
export function AccountPage() {
  const profile = useProfile();
  const update = useUpdateProfile();
  const addresses = useAddresses();
  const count = addresses.data?.length ?? 0;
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

      <Link to="/addresses" className="card row between link-card">
        <span>
          <strong>My addresses</strong>
          <span className="small muted block">
            {addresses.isPending ? '…' : count === 0 ? 'None saved yet' : `${count} saved`}
          </span>
        </span>
        <span aria-hidden>→</span>
      </Link>

      <button className="btn danger" onClick={() => void logout()}>
        Log out
      </button>
    </section>
  );
}
