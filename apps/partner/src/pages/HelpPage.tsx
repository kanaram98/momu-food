import { useState } from 'react';
import { Link } from 'react-router';
import { SUPPORT_PHONE } from '@momu/shared';
import { errorText } from '../api';
import { Icon } from '../components/icons';
import { t } from '../i18n';
import { useReportProblem } from '../queries';

/** Common questions from shops (doc 02 P-HELP-01). Shown through t(). */
const FAQ = [
  {
    q: 'An order came but I can’t make it',
    a: 'Tap Reject and choose the reason. The student pays nothing. Too many rejects lower your shop’s place in the list.',
  },
  {
    q: 'One item ran out after I accepted',
    a: 'Open the order and tap “Item out of stock”. Pick the item. The student has 3 minutes to say OK or cancel.',
  },
  {
    q: 'The food will be late',
    a: 'Tap “Need 10 more min” on the order (once per order). The student is told.',
  },
  {
    q: 'The rider took the food but the app still says Ready',
    a: 'Tap “Rider took the order” so the student sees the food is on the way.',
  },
  {
    q: 'I didn’t hear the new order',
    a: 'Go to More › Set up this device. Test the sound, allow notifications and keep the screen on.',
  },
  {
    q: 'How do I stop orders for a while?',
    a: 'Use the Open / Closed switch, or Busy mode on the Shop status screen to add time instead.',
  },
];

export function HelpPage() {
  const report = useReportProblem();
  const [text, setText] = useState('');
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section className="stack">
      <Link to="/more" className="back">
        <Icon name="back" size={18} /> {t('More')}
      </Link>
      <h2>{t('Help')}</h2>

      <div className="settings-grid">
        <div className="card stack">
          <h3>{t('Common questions')}</h3>
          <div className="faq">
            {FAQ.map((f, i) => (
              <div key={f.q} className={open === i ? 'faq-item open' : 'faq-item'}>
                <button className="faq-q" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                  <span className="grow">{t(f.q)}</span>
                  <Icon name="right" size={18} />
                </button>
                {open === i && <p className="faq-a">{t(f.a)}</p>}
              </div>
            ))}
          </div>
        </div>

        <div className="stack">
          <form
            className="card stack"
            onSubmit={(e) => {
              e.preventDefault();
              report.mutate(text.trim(), { onSuccess: () => setText('') });
            }}
          >
            <h3>{t('Report a problem')}</h3>
            <p className="muted small">{t('Tell Momu what went wrong: an order, a payment, the app. We read every report.')}</p>
            <textarea
              className="input"
              rows={5}
              maxLength={500}
              placeholder={t('e.g. Order MF-261215-004: the rider did not come for 30 minutes')}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="row between">
              <span className="small muted">{text.trim().length}/500</span>
              <button className="btn primary" disabled={text.trim().length < 5 || report.isPending}>
                {t(report.isPending ? 'Sending…' : 'Send report')}
              </button>
            </div>
            {report.isSuccess && !text && <p className="banner success">{t('Thank you. Momu will look into it.')}</p>}
            {report.error && <p className="error-box">{errorText(report.error)}</p>}
          </form>

          <div className="card stack">
            <h3>{t('Talk to Momu')}</h3>
            {SUPPORT_PHONE ? (
              <a className="btn" href={`tel:${SUPPORT_PHONE}`}>
                {t('Call {phone}', { phone: SUPPORT_PHONE })}
              </a>
            ) : (
              <p className="muted small">
                {t('The support phone number will be added here before launch. Until then, send a report.')}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
