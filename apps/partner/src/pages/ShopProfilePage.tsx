import { useState } from 'react';
import { Link } from 'react-router';
import { clockText, formatINR, percentText } from '@momu/shared';
import { errorText } from '../api';
import { Icon } from '../components/icons';
import { ErrorBox, Spinner, Switch } from '../components/ui';
import { useMe, useUpdateProfile } from '../queries';
import type { ShopMe } from '../types';

const PREP = [10, 15, 20, 25, 30, 40, 45];

/** Shop profile (doc 02 P-PROF-01): opening hours and usual cooking time. Owner edits. */
export function ShopProfilePage() {
  const me = useMe();
  if (me.isPending) return <Spinner />;
  if (me.error) return <ErrorBox error={me.error} />;
  return <ProfileForm s={me.data} key={`${me.data.openTime}-${me.data.closeTime}-${me.data.avgPrepMin}`} />;
}

function ProfileForm({ s }: { s: ShopMe }) {
  const update = useUpdateProfile();
  const isOwner = s.staffRole === 'owner';
  const [hasHours, setHasHours] = useState(!!s.openTime);
  const [open, setOpen] = useState(s.openTime ?? '09:00');
  const [close, setClose] = useState(s.closeTime ?? '22:00');
  const [prep, setPrep] = useState(s.avgPrepMin);

  const changed =
    prep !== s.avgPrepMin || hasHours !== !!s.openTime || (hasHours && (open !== s.openTime || close !== s.closeTime));

  function save() {
    update.mutate({
      avgPrepMin: prep,
      openTime: hasHours ? open : null,
      closeTime: hasHours ? close : null,
    });
  }

  return (
    <section className="stack">
      <Link to="/more" className="back">
        <Icon name="back" size={18} /> More
      </Link>
      <h2>Shop profile</h2>
      {!isOwner && <p className="banner amber">Only the owner can change these.</p>}

      <div className="settings-grid">
        <div className="card stack">
          <div className="row gap">
            <span className="set-icon">
              <Icon name="clock" />
            </span>
            <div className="grow">
              <strong>Opening hours</strong>
              <p className="muted small">
                Students see when you open. The shop closes by itself at closing time; you can’t open outside these
                hours.
              </p>
            </div>
            <Switch label="Fixed opening hours" on={hasHours} disabled={!isOwner} onChange={setHasHours} />
          </div>
          {hasHours ? (
            <div className="row gap wrap">
              <label className="field grow">
                <span>Opens at</span>
                <input className="input" type="time" value={open} disabled={!isOwner} onChange={(e) => setOpen(e.target.value)} />
              </label>
              <label className="field grow">
                <span>Closes at</span>
                <input className="input" type="time" value={close} disabled={!isOwner} onChange={(e) => setClose(e.target.value)} />
              </label>
            </div>
          ) : (
            <p className="small">No fixed hours: you open and close with the switch.</p>
          )}
          {hasHours && open && close && (
            <p className="small hint">
              {clockText(open)} to {clockText(close)}
              {close <= open ? ' (past midnight)' : ''}
            </p>
          )}
        </div>

        <div className="card stack">
          <div className="row gap">
            <span className="set-icon">
              <Icon name="fire" />
            </span>
            <div className="grow">
              <strong>Usual cooking time</strong>
              <p className="muted small">Used for the delivery time students see, and chosen first when you accept.</p>
            </div>
          </div>
          <div className="pills">
            {PREP.map((m) => (
              <button key={m} className={prep === m ? 'pill-btn on' : 'pill-btn'} disabled={!isOwner} onClick={() => setPrep(m)}>
                {m} min
              </button>
            ))}
          </div>
        </div>

        <div className="card stack">
          <strong>Set by Momu</strong>
          <div className="facts">
            <div className="stat">
              <strong>{formatINR(s.packagingPaise)}</strong>
              <span>Packaging per order</span>
            </div>
            <div className="stat">
              <strong>{percentText(s.commissionBp)}</strong>
              <span>Momu commission on food, + 18% GST</span>
            </div>
            <div className="stat">
              <strong className="small-stat">{s.phone}</strong>
              <span>Shop phone</span>
            </div>
          </div>
          <p className="small muted">{s.addressText}</p>
          <p className="small muted">To change these, send a report from Help.</p>
        </div>
      </div>

      {isOwner && (
        <div className="row gap">
          <button className="btn primary big" disabled={!changed || update.isPending} onClick={save}>
            {update.isPending ? 'Saving…' : 'Save changes'}
          </button>
          {update.isSuccess && !changed && <span className="small success-text">Saved</span>}
        </div>
      )}
      {update.error && <p className="error-box">{errorText(update.error)}</p>}
    </section>
  );
}
