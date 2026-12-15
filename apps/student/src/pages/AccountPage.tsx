import { useState } from 'react';
import { Link } from 'react-router';
import { logout } from '../api';
import { ProfileForm } from '../components/ProfileForm';
import { Icon, type IconName } from '../components/icons';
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
        <div className="profile-card">
          <span className="avatar big">{profile.data.name?.trim().charAt(0).toUpperCase() || '?'}</span>
          <div className="grow stack tight">
            <strong className="profile-name">{profile.data.name}</strong>
            <span className="small">{profile.data.phone}</span>
            {profile.data.secondPhone && <span className="small">Second phone: {profile.data.secondPhone}</span>}
            <span className="small">Language: {profile.data.language === 'hi' ? 'हिन्दी' : 'English'}</span>
          </div>
          <button
            type="button"
            className="round-btn"
            aria-label="Edit profile"
            onClick={() => {
              update.reset();
              setEditing(true);
            }}
          >
            <Icon name="edit" />
          </button>
        </div>
      )}

      <div className="card list menu-rows">
        <MenuRow
          to="/addresses"
          icon="pin"
          title="My addresses"
          sub={addresses.isPending ? '…' : count === 0 ? 'None saved yet' : `${count} saved`}
        />
        <MenuRow to="/orders" icon="orders" title="Your orders" sub="On the way and past orders" />
        <MenuRow to="/terms" icon="info" title="Terms" sub="Rules for using Momu" />
        <MenuRow to="/privacy" icon="lock" title="Privacy Policy" sub="What we keep and why" />
      </div>

      <button className="btn danger row gap center-row" onClick={() => void logout()}>
        <Icon name="logout" /> Log out
      </button>
    </section>
  );
}

function MenuRow({ to, icon, title, sub }: { to: string; icon: IconName; title: string; sub: string }) {
  return (
    <Link to={to} className="item-row menu-row">
      <span className="info-icon">
        <Icon name={icon} />
      </span>
      <span className="grow">
        <strong className="block">{title}</strong>
        <span className="small muted">{sub}</span>
      </span>
      <Icon name="right" className="muted" />
    </Link>
  );
}
