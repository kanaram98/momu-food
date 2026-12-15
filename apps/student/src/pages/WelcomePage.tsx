import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { logout } from '../api';
import { ProfileForm } from '../components/ProfileForm';
import { LoginHero } from './LoginPage';
import { ErrorBox, Spinner } from '../components/ui';
import { useProfile, useSetupProfile } from '../queries';

/**
 * First-time profile (doc 01 S-AUTH-03): name, optional second phone, language, and the
 * Terms and Privacy Policy tick box. Shown after the first login, and again whenever the
 * terms change. The delivery address is asked at the first order, not here.
 */
export function WelcomePage() {
  const profile = useProfile();
  const setup = useSetupProfile();
  const [accepted, setAccepted] = useState(false);

  if (profile.isPending) return <Spinner />;
  if (profile.error) return <ErrorBox error={profile.error} />;
  if (!profile.data.needsSetup) return <Navigate to="/" replace />;
  const p = profile.data;
  const returning = !!p.name; // has a name already: only the terms changed

  return (
    <div className="login">
      <LoginHero />
      <div className="login-card">
        <h2>{returning ? 'Please check' : 'Welcome!'}</h2>
        <p className="muted">
          {returning ? 'Our Terms or Privacy Policy changed. Please check your details and accept them to continue.' : 'Tell us a little about you.'}
        </p>

        <ProfileForm
          initial={p}
          submitLabel="Continue"
          busy={setup.isPending}
          error={setup.error}
          canSubmit={accepted}
          onSubmit={(v) => setup.mutate({ ...v, acceptTerms: true })}
          extra={
            <label className="tick">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
              <span>
                I accept the{' '}
                <Link to="/terms" target="_blank">
                  Terms
                </Link>{' '}
                and{' '}
                <Link to="/privacy" target="_blank">
                  Privacy Policy
                </Link>
              </span>
            </label>
          }
        />
        <p className="hint">Logged in as {p.phone}.</p>
        <button type="button" className="btn link" onClick={() => void logout()}>
          Not you? Log out
        </button>
      </div>
    </div>
  );
}
