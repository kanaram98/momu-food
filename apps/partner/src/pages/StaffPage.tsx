import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { staffAddSchema } from '@momu/shared';
import { errorText } from '../api';
import { Icon } from '../components/icons';
import { day, ErrorBox, Spinner } from '../components/ui';
import { useAddStaff, useMe, useRemoveStaff, useStaff } from '../queries';
import type { StaffPerson } from '../types';

/** "+919000000041" -> "+91 90000 00041", easier to read out to someone. */
const phoneText = (p: string) => `${p.slice(0, 3)} ${p.slice(3, 8)} ${p.slice(8)}`;

const CAN = [
  'Get the new-order alert',
  'Accept, reject and mark orders ready',
  'Switch items in or out of stock',
  'Use Busy mode',
];
const OWNER_ONLY = [
  'Change the menu and prices',
  'Change opening hours',
  'See earnings',
  'Add or remove staff',
];

/** Shop-Staff (doc 02 P-AUTH-03): the owner adds and removes up to 5 staff phones. */
export function StaffPage() {
  const me = useMe();
  if (me.isPending) return <Spinner />;
  if (me.error) return <ErrorBox error={me.error} />;
  return (
    <section className="stack">
      <Link to="/more" className="back">
        <Icon name="back" size={18} /> More
      </Link>
      <h2>Staff</h2>
      {me.data.staffRole === 'owner' ? (
        <StaffScreen />
      ) : (
        <p className="banner amber">Only the owner can see and change staff.</p>
      )}
    </section>
  );
}

function StaffScreen() {
  const staff = useStaff();
  if (staff.isPending) return <Spinner />;
  if (staff.error) return <ErrorBox error={staff.error} />;
  const { people, staffCount, staffLimit } = staff.data;
  const full = staffCount >= staffLimit;

  return (
    <div className="settings-grid">
      <div className="stack">
        <div className="card list">
          {people.map((p) => (
            <PersonRow key={p.id} p={p} />
          ))}
        </div>
        <p className="small muted">
          {staffCount} of {staffLimit} staff phones used.
        </p>
      </div>
      <div className="stack">
        {full ? (
          <p className="banner amber">
            You have {staffLimit} staff phones, the most a shop can have. Remove one to add someone
            new.
          </p>
        ) : (
          <AddStaffForm />
        )}
        <div className="card stack">
          <strong>What staff can do</strong>
          <ul className="ticks">
            {CAN.map((t) => (
              <li key={t}>
                <Icon name="check" size={16} /> {t}
              </li>
            ))}
          </ul>
          <strong>Only you, the owner, can</strong>
          <ul className="ticks no">
            {OWNER_ONLY.map((t) => (
              <li key={t}>
                <Icon name="x" size={16} /> {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function PersonRow({ p }: { p: StaffPerson }) {
  const remove = useRemoveStaff();
  const [asking, setAsking] = useState(false);
  const name = p.name ?? 'No name';

  return (
    <div className="item-row">
      <span className={p.role === 'owner' ? 'person-mark owner' : 'person-mark'} aria-hidden>
        {name.charAt(0).toUpperCase()}
      </span>
      <span className="grow">
        <strong className="block">
          {name}
          {p.isMe && <span className="muted"> (you)</span>}
        </strong>
        <span className="small muted">
          {phoneText(p.phone)}
          {p.role === 'staff' && ` · added ${day(p.addedAt)}`}
        </span>
        {remove.error && <span className="small error-text block">{remove.error.message}</span>}
      </span>
      {p.role === 'owner' ? (
        <span className="pill owner-pill">Owner</span>
      ) : asking ? (
        <span className="row gap">
          <button className="btn small ghost" onClick={() => setAsking(false)}>
            Keep
          </button>
          <button
            className="btn small danger"
            disabled={remove.isPending}
            onClick={() => remove.mutate(p.id)}
          >
            {remove.isPending ? 'Removing…' : 'Remove'}
          </button>
        </span>
      ) : (
        <button
          className="icon-btn"
          title={`Remove ${name}`}
          aria-label={`Remove ${name}`}
          onClick={() => setAsking(true)}
        >
          <Icon name="trash" size={18} />
        </button>
      )}
    </div>
  );
}

function AddStaffForm() {
  const add = useAddStaff();
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [added, setAdded] = useState<{ name: string; phone: string } | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = staffAddSchema.safeParse({ phone, name });
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? 'Check the phone and name');
      return;
    }
    setProblem(null);
    setAdded(null);
    add.mutate(parsed.data, {
      onSuccess: () => {
        setAdded(parsed.data);
        setPhone('');
        setName('');
      },
    });
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <div className="row gap">
        <span className="set-icon">
          <Icon name="plus" />
        </span>
        <div className="grow">
          <strong>Add staff</strong>
          <p className="muted small">
            They log in to Momu Partner with this number and an OTP. No password needed.
          </p>
        </div>
      </div>
      <label className="field">
        <span>Mobile number</span>
        <input
          className="input"
          type="tel"
          inputMode="numeric"
          autoComplete="off"
          placeholder="10-digit number"
          maxLength={14}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </label>
      <label className="field">
        <span>Name</span>
        <input
          className="input"
          autoComplete="off"
          placeholder="e.g. Sita"
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <button className="btn primary" disabled={add.isPending || !phone.trim() || !name.trim()}>
        {add.isPending ? 'Adding…' : 'Add staff'}
      </button>
      {(problem || add.error) && <p className="error-box">{problem ?? errorText(add.error)}</p>}
      {added && (
        <p className="banner success">
          {added.name} can now log in with {phoneText(added.phone)}.
        </p>
      )}
    </form>
  );
}
