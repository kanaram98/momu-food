import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { api, errorText, getToken, IS_TEST, setToken } from '../api';

/**
 * Doc 01 S-AUTH-01: phone number, then the 6-digit OTP. A new number creates a student account.
 * Still to come (Phase S1): resend after 30 seconds, and the first-time profile after login.
 */
export function LoginPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [demoCode, setDemoCode] = useState('');

  if (getToken()) return <Navigate to="/" replace />;

  async function sendOtp(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api<{ demoCode?: string }>('/auth/otp/request', { method: 'POST', body: { phone, app: 'student' } });
      setDemoCode(res.demoCode ?? '');
      setStep('otp');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api<{ token: string }>('/auth/otp/verify', {
        method: 'POST',
        body: { phone, app: 'student', code },
      });
      setToken(res.token); // stays logged in for 30 days (S-AUTH-02)
      navigate('/', { replace: true });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <LoginHero />
      <div className="login-card">
        <h2>{step === 'phone' ? 'Log in or sign up' : 'Enter the OTP'}</h2>

        {step === 'phone' ? (
          <form onSubmit={sendOtp} className="stack">
            <label className="field">
              <span>Your mobile number</span>
              <div className="phone-input">
                <span>+91</span>
                <input
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  placeholder="10-digit number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  autoFocus
                />
              </div>
            </label>
            {IS_TEST && (
              <div className="banner amber small">
                Test number (fake): <b>9000000001</b> has saved addresses. Any other 9000000xxx number makes a new
                test account.
              </div>
            )}
            <button className="btn primary" disabled={busy || phone.length !== 10}>
              {busy ? 'Sending…' : 'Send OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={verify} className="stack">
            <label className="field">
              <span>Enter the 6-digit OTP sent to +91 {phone}</span>
              <input
                className="input otp-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                autoFocus
              />
            </label>
            {demoCode ? (
              <div className="banner amber">
                Test mode: your OTP is <b>{demoCode}</b> (a real student gets it by SMS)
              </div>
            ) : (
              <p className="hint">The OTP works for 5 minutes. (Test mode: it is printed in the API terminal.)</p>
            )}
            <button className="btn primary" disabled={busy || code.length !== 6}>
              {busy ? 'Checking…' : 'Verify and continue'}
            </button>
            <button
              type="button"
              className="btn link"
              onClick={() => {
                setStep('phone');
                setCode('');
                setError('');
              }}
            >
              Change number
            </button>
          </form>
        )}
        {error && <p className="error-box">{error}</p>}
      </div>
    </div>
  );
}

/** Top half of the login screen: brand, a row of food icons and the promise. */
export function LoginHero() {
  return (
    <div className="login-hero">
      <div className="food-cloud" aria-hidden>
        {['🥟', '🍛', '🍕', '☕', '🍜', '🌯'].map((f) => (
          <span key={f}>{f}</span>
        ))}
      </div>
      <h1 className="brand big">
        Momu <span>Foods</span>
      </h1>
      <p>Food from shops near Achrol, Amity and NIMS, at fair prices.</p>
    </div>
  );
}
