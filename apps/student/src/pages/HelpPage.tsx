import { useState } from 'react';
import { Link } from 'react-router';
import { formatINR, ORDER_RULES, SUPPORT_PHONE } from '@momu/shared';
import { errorText } from '../api';
import { Icon } from '../components/icons';
import { useReportProblem } from '../queries';

const money = (p: number) => formatINR(p).replace('.00', '');

/** Common questions (doc 01 S-HELP-01). Short answers in plain words. */
const FAQ = [
  {
    q: 'How do I pay?',
    a: 'Cash on delivery: pay the rider when the food reaches you. Paying online comes later.',
  },
  {
    q: 'What is the delivery code?',
    a: 'A 4-digit code on your order screen. Tell it to the rider only when you have your food. It keeps your order safe.',
  },
  {
    q: 'Can I cancel?',
    a: `Free until the shop accepts. After that the shop is cooking, so cancelling costs ${money(ORDER_RULES.cancelFeeAfterAccept)}, added to your next order. Once the rider has the food, it can’t be cancelled.`,
  },
  {
    q: 'An item ran out after I ordered',
    a: 'The shop asks you on the order screen. Say OK to get the rest (you pay less), or cancel with no fee. With no answer in 3 minutes, the order is cancelled.',
  },
  {
    q: 'My food is late',
    a: 'The order screen says “Running late” and shows your rider. You can call the rider from there.',
  },
  {
    q: 'Why can’t I order? My account says paused',
    a: 'Momu pauses an account after many cancelled or refused orders. The reason is shown on your account. Contact Momu to order again.',
  },
  {
    q: 'How do I delete my account?',
    a: 'Account › Delete my account. We send an OTP to your number to make sure it is you.',
  },
];

export function HelpPage() {
  const report = useReportProblem();
  const [open, setOpen] = useState<number | null>(null);
  const [text, setText] = useState('');

  return (
    <section className="stack">
      <Link to="/account" className="page-head">
        <span className="round-btn small" aria-hidden>
          <Icon name="back" />
        </span>
        <h2 className="grow">Help</h2>
      </Link>

      <div className="card list faq">
        {FAQ.map((f, i) => (
          <div key={f.q} className={open === i ? 'faq-item open' : 'faq-item'}>
            <button
              type="button"
              className="faq-q"
              aria-expanded={open === i}
              onClick={() => setOpen(open === i ? null : i)}
            >
              <span className="grow">{f.q}</span>
              <Icon name="down" size={18} />
            </button>
            {open === i && <p className="faq-a">{f.a}</p>}
          </div>
        ))}
      </div>

      <form
        className="card stack"
        onSubmit={(e) => {
          e.preventDefault();
          report.mutate(text.trim(), { onSuccess: () => setText('') });
        }}
      >
        <h3 className="card-title">Report a problem</h3>
        <span className="small muted">
          Wrong item, rude rider, app trouble: tell us. Add the order number if you have it.
        </span>
        <textarea
          className="input"
          rows={4}
          maxLength={500}
          placeholder="What went wrong?"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="row between">
          <span className="small muted">{text.trim().length}/500</span>
          <button
            className="btn primary small"
            disabled={text.trim().length < 5 || report.isPending}
          >
            {report.isPending ? 'Sending…' : 'Send'}
          </button>
        </div>
        {report.isSuccess && !text && <p className="banner">Thanks! Momu will look into it.</p>}
        {report.error && <p className="error-box">{errorText(report.error)}</p>}
      </form>

      {SUPPORT_PHONE && (
        <a className="btn" href={`tel:${SUPPORT_PHONE}`}>
          <Icon name="phone" /> Call Momu
        </a>
      )}
    </section>
  );
}
