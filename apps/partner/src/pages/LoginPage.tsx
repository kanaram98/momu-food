import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { api, errorText, getToken, IS_DEMO, setToken } from '../api';
import { Icon } from '../components/icons';
import { LangSwitch, t } from '../i18n';

/** Shop-Login screen: phone number, then the 6-digit OTP. */
export function LoginPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [demoCode, setDemoCode] = useState('');

  if (getToken()) return <Navigate to="/orders" replace />;

  async function sendOtp(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api<{ demoCode?: string }>('/auth/otp/request', { method: 'POST', body: { phone, app: 'partner' } });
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
        body: { phone, app: 'partner', code },
      });
      setToken(res.token); // stays logged in, so no order is missed
      navigate('/orders', { replace: true });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <div className="login-side">
        <span className="logo-mark big" aria-hidden>
          M
        </span>
        <h1 className="brand big">
          Momu <span>Partner</span>
        </h1>
        <p>{t('Orders from students near you, at a lower commission.')}</p>
        <ul className="login-points">
          <li>
            <Icon name="bell" /> {t('New orders show up by themselves')}
          </li>
          <li>
            <Icon name="menu" /> {t('Switch items in or out of stock in one tap')}
          </li>
          <li>
            <Icon name="bike" /> {t('Momu riders pick up from your counter')}
          </li>
        </ul>
      </div>
      <div className="login-card">
        <LangSwitch />
        <h2>{t(step === 'phone' ? 'Log in to your shop' : 'Enter the OTP')}</h2>

        {step === 'phone' ? (
          <form onSubmit={sendOtp} className="stack">
            <label className="field">
              <span>{t('Shop phone number')}</span>
              <div className="phone-input">
                <span>+91</span>
                <input
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  placeholder={t('10-digit number')}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  autoFocus
                />
              </div>
            </label>
            <p className="hint">{t('Use the number Momu registered for your shop.')}</p>
            {(IS_DEMO || import.meta.env.VITE_TEST_MODE === '1') && (
              <div className="banner amber small">
                {t('Demo test numbers (fake):')} <b>9000000011</b> {t('shop owner')} · <b>9000000012</b> {t('staff')} ·{' '}
                <b>9000000021</b> {t('another shop')} · <b>9000000022</b> {t('momo shop')}
              </div>
            )}
            <button className="btn primary" disabled={busy || phone.length !== 10}>
              {t(busy ? 'Sending…' : 'Send OTP')}
            </button>
          </form>
        ) : (
          <form onSubmit={verify} className="stack">
            <label className="field">
              <span>{t('Enter the 6-digit OTP sent to +91 {phone}', { phone })}</span>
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
                {t('Test mode: your OTP is')} <b>{demoCode}</b> {t('(a real shop gets it by SMS)')}
              </div>
            ) : (
              <p className="hint">{t('The OTP works for 5 minutes. (Test mode: it is printed in the API terminal.)')}</p>
            )}
            <button className="btn primary" disabled={busy || code.length !== 6}>
              {t(busy ? 'Checking…' : 'Verify and log in')}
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
              {t('Change number')}
            </button>
          </form>
        )}
        {error && <p className="error-box">{error}</p>}
      </div>
    </div>
  );
}
