import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { formatINR } from '@momu/shared';
import { errorText, logout } from '../api';
import { turnOffAlerts, turnOnAlerts, usePushState } from '../push';
import { ProfileForm } from '../components/ProfileForm';
import { Icon, type IconName } from '../components/icons';
import { ErrorBox, Spinner, Switch } from '../components/ui';
import { useAddresses, useProfile, useUpdateProfile, useWallet } from '../queries';

/**
 * Account: profile (edit name, second phone, language: doc 01 S-AUTH-04), a paused account's
 * reason, money owed (cancel fees), order alerts, addresses, help, delete account and log out.
 */
export function AccountPage() {
  const profile = useProfile();
  const update = useUpdateProfile();
  const addresses = useAddresses();
  const wallet = useWallet();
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
            Your login number {profile.data.phone} can't be changed here. Call Momu support to
            change it.
          </p>
        </div>
      ) : (
        <div className="profile-card">
          <span className="avatar big">
            {profile.data.name?.trim().charAt(0).toUpperCase() || '?'}
          </span>
          <div className="grow stack tight">
            <strong className="profile-name">{profile.data.name}</strong>
            <span className="small">{profile.data.phone}</span>
            {profile.data.secondPhone && (
              <span className="small">Second phone: {profile.data.secondPhone}</span>
            )}
            <span className="small">
              Language: {profile.data.language === 'hi' ? 'हिन्दी' : 'English'}
            </span>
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

      {profile.data?.status === 'paused' && (
        <div className="banner amber row gap">
          <Icon name="lock" />
          <span>
            <b>Your account is paused</b>, so you can’t order right now.
            {profile.data.statusReason && <> Reason: {profile.data.statusReason}.</>} Contact Momu
            from Help.
          </span>
        </div>
      )}

      {profile.data && profile.data.duesPaise > 0 && (
        <div className="card stack dues-card">
          <div className="row between">
            <strong>To pay with your next order</strong>
            <strong className="dues-total">{formatINR(profile.data.duesPaise)}</strong>
          </div>
          {profile.data.dues.map((d) => (
            <Link key={d.id} to={`/orders/${d.orderId}`} className="row between small muted">
              <span>{d.reason}</span>
              <span>{formatINR(d.amountPaise)}</span>
            </Link>
          ))}
        </div>
      )}

      <AlertsRow />

      <div className="card list menu-rows">
        <MenuRow
          to="/addresses"
          icon="pin"
          title="My addresses"
          sub={addresses.isPending ? '…' : count === 0 ? 'None saved yet' : `${count} saved`}
        />
        <MenuRow to="/orders" icon="orders" title="Your orders" sub="On the way and past orders" />
        <MenuRow
          to="/credit"
          icon="wallet"
          title="Momu credit"
          sub={wallet.data ? `${formatINR(wallet.data.balancePaise)} to use on your next order` : 'Refunds and late-delivery credit'}
        />
        <MenuRow to="/help" icon="help" title="Help" sub="Questions and Report a problem" />
        <MenuRow to="/terms" icon="info" title="Terms" sub="Rules for using Momu" />
        <MenuRow to="/privacy" icon="lock" title="Privacy Policy" sub="What we keep and why" />
      </div>

      <button className="btn danger row gap center-row" onClick={() => void logout()}>
        <Icon name="logout" /> Log out
      </button>
      <Link to="/account/delete" className="btn link center-row delete-link">
        Delete my account
      </Link>
    </section>
  );
}

/** Order alerts on this phone (S-NOTIF-01): only when the browser and the server support them. */
function AlertsRow() {
  const push = usePushState();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  useEffect(() => {
    if (!push.available) return;
    void navigator.serviceWorker
      .getRegistration()
      .then((r) => r?.pushManager.getSubscription())
      .then((sub) => setSubscribed(!!sub));
  }, [push.available]);
  if (!push.available) return null;
  const on = subscribed && push.permission === 'granted';
  return (
    <div className="card row gap alerts-row">
      <span className="info-icon">
        <Icon name="bell" />
      </span>
      <span className="grow">
        <strong className="block">Order alerts</strong>
        <span className="small muted">
          {push.permission === 'denied'
            ? 'Blocked: allow notifications in your browser settings'
            : 'When the shop accepts and the rider arrives'}
        </span>
        {error && <span className="small out-text block">{error}</span>}
      </span>
      <Switch
        label="Order alerts"
        on={on}
        disabled={busy || push.permission === 'denied'}
        onChange={async (v) => {
          setBusy(true);
          setError(null);
          try {
            if (v) {
              const p = await turnOnAlerts(push.publicKey!);
              push.setPermission(p);
              setSubscribed(p === 'granted');
            } else {
              await turnOffAlerts();
              setSubscribed(false);
              push.dismiss();
            }
          } catch (e) {
            setError(errorText(e));
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

function MenuRow({
  to,
  icon,
  title,
  sub,
}: {
  to: string;
  icon: IconName;
  title: string;
  sub: string;
}) {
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
