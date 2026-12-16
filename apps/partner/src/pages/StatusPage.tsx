import { Link } from 'react-router';
import { errorText } from '../api';
import { Icon } from '../components/icons';
import { t } from '../i18n';
import { ErrorBox, Spinner, Switch, clock } from '../components/ui';
import { useMe, useUpdateStatus } from '../queries';

const EXTRAS = [0, 10, 20, 30] as const;
const SPANS = [30, 60, 120];

/** Shop-Status: Open/Closed, busy mode and the most-open-orders limit. */
export function StatusPage() {
  const me = useMe();
  const update = useUpdateStatus();
  if (me.isPending) return <Spinner />;
  if (me.error) return <ErrorBox error={me.error} />;
  const s = me.data;
  const busyExtra = (s.busy?.extraMin ?? 0) as (typeof EXTRAS)[number];

  return (
    <section className="stack">
      <Link to="/more" className="back">
        <Icon name="back" size={18} /> {t('More')}
      </Link>
      <h2>{t('Shop status')}</h2>

      <div className="settings-grid">
      <div className="card row gap setting">
        <span className={s.isOpen ? 'set-icon on' : 'set-icon'}>
          <Icon name="power" />
        </span>
        <div className="grow">
          <strong>{t(s.isOpen ? 'Open' : 'Closed')}</strong>
          <p className="muted small">
            {t(s.isOpen ? 'Students can order from you now.' : 'Students see your shop greyed out.')}
          </p>
        </div>
        <Switch label={t('Shop open')} on={s.isOpen} onChange={(isOpen) => update.mutate({ isOpen })} />
      </div>

      <div className="card stack setting">
        <div className="row gap">
          <span className={s.busy ? 'set-icon warn' : 'set-icon'}>
            <Icon name="fire" />
          </span>
          <strong>{t('Busy mode')}</strong>
        </div>
        <p className="muted small">{t('Students see a longer delivery time. Use it instead of rejecting orders.')}</p>
        <p className="small">{s.busy
            ? t('Busy: +{n} min until {time}', { n: s.busy.extraMin, time: clock(s.busy.until) })
            : t('Busy mode is off.')}</p>
        <p className="label">{t('Add to cooking time')}</p>
        <div className="pills">
          {EXTRAS.map((m) => (
            <button
              key={m}
              className={busyExtra === m ? 'pill-btn on' : 'pill-btn'}
              onClick={() => update.mutate(m === 0 ? { busyExtraMin: 0 } : { busyExtraMin: m, busyForMin: 60 })}
            >
              {m === 0 ? t('Off') : t('+{n} min', { n: m })}
            </button>
          ))}
        </div>
        {busyExtra !== 0 && (
          <>
            <p className="label">{t('For how long (from now)')}</p>
            <div className="pills">
              {SPANS.map((m) => (
                <button key={m} className="pill-btn" onClick={() => update.mutate({ busyExtraMin: busyExtra, busyForMin: m })}>
                  {m < 60 ? t('{n} min', { n: m }) : t(m > 60 ? '{n} hours' : '1 hour', { n: m / 60 })}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="card row gap setting wrap">
        <span className="set-icon">
          <Icon name="gauge" />
        </span>
        <div className="grow">
          <strong>{t('Most orders at one time')}</strong>
          <p className="muted small">{t('When this many are open, new orders wait until you finish one.')}</p>
        </div>
        <div className="stepper">
          <button
            aria-label={t('Fewer')}
            onClick={() =>
              update.mutate({ maxOpenOrders: s.maxOpenOrders && s.maxOpenOrders > 1 ? s.maxOpenOrders - 1 : null })
            }
          >
            −
          </button>
          <span>{s.maxOpenOrders ?? t('No limit')}</span>
          <button
            aria-label={t('More')}
            onClick={() => update.mutate({ maxOpenOrders: Math.min(50, (s.maxOpenOrders ?? 0) + 1) })}
          >
            +
          </button>
        </div>
      </div>
      </div>
      {update.error && <p className="error-box">{errorText(update.error)}</p>}
    </section>
  );
}
