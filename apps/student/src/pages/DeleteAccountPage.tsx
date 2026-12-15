import { useState } from 'react';
import { Link } from 'react-router';
import { errorText, logout } from '../api';
import { Icon } from '../components/icons';
import { ErrorBox, Spinner } from '../components/ui';
import { useDeleteAccount, useProfile, useRequestOtp } from '../queries';

/**
 * Delete my account (doc 01 S-AUTH-06). A fresh OTP proves it is really the student. Not
 * possible while an order is on its way (the server says so).
 */
export function DeleteAccountPage() {
  const profile = useProfile();
  const otp = useRequestOtp();
  const remove = useDeleteAccount();
  const [code, setCode] = useState('');
  const [sure, setSure] = useState(false);

  if (profile.isPending) return <Spinner />;
  if (profile.error) return <ErrorBox error={profile.error} />;
  const phone = profile.data.phone;

  if (remove.isSuccess) {
    return (
      <section className="stack">
        <div className="empty big-empty">
          <span className="empty-icon">👋</span>
          <h2>Your account is deleted</h2>
          <p>Your name, numbers and addresses are wiped. You can sign up again any time.</p>
          <button type="button" className="btn primary" onClick={() => void logout()}>
            Done
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="stack">
      <Link to="/account" className="page-head">
        <span className="round-btn small" aria-hidden>
          <Icon name="back" />
        </span>
        <h2 className="grow">Delete my account</h2>
      </Link>

      <div className="card stack">
        <p>When you delete your account:</p>
        <ul className="plain-list">
          <li>Your name, phone numbers and saved addresses are wiped.</li>
          <li>Past orders stay with the shop and Momu for their accounts, without your address.</li>
          <li>Any unpaid cancel fee is not removed.</li>
          <li>This can’t be undone. You can sign up again later as a new account.</li>
        </ul>
        <label className="row gap check-row">
          <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
          <span>I understand. Delete my account.</span>
        </label>
      </div>

      {sure && (
        <div className="card stack">
          {!otp.isSuccess ? (
            <>
              <span>We’ll send an OTP to {phone} to make sure it is you.</span>
              <button
                type="button"
                className="btn primary"
                disabled={otp.isPending}
                onClick={() => otp.mutate(phone)}
              >
                {otp.isPending ? 'Sending…' : 'Send OTP'}
              </button>
            </>
          ) : (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                remove.mutate(code);
              }}
            >
              <label className="field">
                <span>OTP sent to {phone}</span>
                <input
                  className="input otp-input"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                />
              </label>
              {otp.data.demoCode && (
                <p className="small muted">Test mode: the OTP is {otp.data.demoCode}</p>
              )}
              <button className="btn danger" disabled={code.length !== 6 || remove.isPending}>
                {remove.isPending ? 'Deleting…' : 'Delete my account'}
              </button>
            </form>
          )}
          {(otp.error || remove.error) && (
            <p className="error-box">{errorText(otp.error ?? remove.error)}</p>
          )}
        </div>
      )}
    </section>
  );
}
