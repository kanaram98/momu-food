import { useState, type FormEvent, type ReactNode } from 'react';
import { profileSchema, type AppLanguage, type ProfileInput } from '@momu/shared';
import { errorText } from '../api';

/** Name, second phone and language: used by the first-time profile and by "Edit profile". */
export function ProfileForm({
  initial,
  submitLabel,
  busy,
  error,
  onSubmit,
  extra,
  canSubmit = true,
}: {
  initial?: { name?: string | null; secondPhone?: string | null; language?: AppLanguage };
  submitLabel: string;
  busy: boolean;
  error: unknown;
  onSubmit: (v: ProfileInput) => void;
  /** More fields shown above the button (the terms tick box on the first-time screen). */
  extra?: ReactNode;
  canSubmit?: boolean;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  // The box shows the 10 digits; the API keeps +91 in front.
  const [second, setSecond] = useState(initial?.secondPhone?.slice(-10) ?? '');
  const [language, setLanguage] = useState<AppLanguage>(initial?.language ?? 'en');
  const [formError, setFormError] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    const values = { name, secondPhone: second, language };
    // Same rules as the API (from @momu/shared), so mistakes show at once.
    const check = profileSchema.safeParse(values);
    if (!check.success) {
      setFormError(check.error.issues[0]?.message ?? 'Check the form');
      return;
    }
    setFormError('');
    onSubmit(values);
  }

  return (
    <form onSubmit={submit} className="stack">
      <label className="field">
        <span>Your name</span>
        <input
          className="input"
          autoComplete="name"
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus={!initial?.name}
        />
      </label>

      <label className="field">
        <span>
          Second phone <span className="muted">(optional)</span>
        </span>
        <div className="phone-input">
          <span>+91</span>
          <input
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            placeholder="10-digit number"
            value={second}
            onChange={(e) => setSecond(e.target.value.replace(/\D/g, ''))}
          />
        </div>
        <span className="hint">The rider calls this number if your main phone is off.</span>
      </label>

      <fieldset className="field plain">
        <legend>Language</legend>
        <div className="segmented">
          <button type="button" className={language === 'en' ? 'on' : ''} onClick={() => setLanguage('en')}>
            English
          </button>
          <button type="button" className={language === 'hi' ? 'on' : ''} onClick={() => setLanguage('hi')} lang="hi">
            हिन्दी
          </button>
        </div>
        {language === 'hi' && <span className="hint">Hindi screens are coming soon. Saved for now.</span>}
      </fieldset>

      {extra}

      {(formError || !!error) && <p className="error-box">{formError || errorText(error)}</p>}
      <button className="btn primary" disabled={busy || !canSubmit}>
        {busy ? 'Saving…' : submitLabel}
      </button>
    </form>
  );
}
