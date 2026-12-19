import { useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { setKeepAwake, unlockSound, useKeepAwake, wakeLockSupported } from '../alerts';
import { Icon, type IconName } from '../components/icons';
import { t } from '../i18n';
import { Switch } from '../components/ui';

/**
 * First-time setup (doc 02 P-SET-01): what a shop phone or computer needs so no order is
 * missed. Ticks are kept on this device only: each phone at the counter is set up once.
 */
const KEY = 'momu.partner.setup';
type Step = 'sound' | 'battery' | 'home';

const listeners = new Set<() => void>();
function read(): Record<Step, boolean> {
  try {
    return { sound: false, battery: false, home: false, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { sound: false, battery: false, home: false };
  }
}
let saved = read();
function tick(step: Step, on = true) {
  saved = { ...saved, [step]: on };
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    /* storage blocked */
  }
  listeners.forEach((l) => l());
}
const useSaved = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => saved,
  );

const notifyState = () => ('Notification' in window ? Notification.permission : 'unsupported');

/** How many of the 5 steps are done (for the reminder on the Orders screen). */
export function useSetupProgress() {
  const s = useSaved();
  const awake = useKeepAwake();
  const notify = notifyState();
  const done = [
    s.sound,
    notify === 'granted' || notify === 'unsupported',
    awake || !wakeLockSupported(),
    s.battery,
    s.home,
  ].filter(Boolean).length;
  return { done, total: 5 };
}

export function SetupPage() {
  const s = useSaved();
  const awake = useKeepAwake();
  const [notify, setNotify] = useState(notifyState);
  const { done, total } = useSetupProgress();

  const steps: { id: string; icon: IconName; title: string; text: string; done: boolean; action: React.ReactNode }[] = [
    {
      id: 'sound',
      icon: 'bell',
      title: t('Turn on the order sound'),
      text: t('A new order rings again and again until someone accepts or rejects it. Turn the phone volume up.'),
      done: s.sound,
      action: (
        <button
          className="btn small primary"
          onClick={() => {
            void unlockSound(true);
            tick('sound');
          }}
        >
          <Icon name="bell" size={16} /> {t('Test sound')}
        </button>
      ),
    },
    {
      id: 'notify',
      icon: 'info',
      title: t('Allow notifications'),
      text: t('So you hear about orders while another app is open.'),
      done: notify === 'granted' || notify === 'unsupported',
      action:
        notify === 'default' ? (
          <button className="btn small" onClick={() => void Notification.requestPermission().then(setNotify)}>
            {t('Allow')}
          </button>
        ) : notify === 'denied' ? (
          <span className="small urgent">{t('Blocked: allow it in the browser settings')}</span>
        ) : notify === 'unsupported' ? (
          <span className="small muted">{t('Not on this browser')}</span>
        ) : null,
    },
    {
      id: 'awake',
      icon: 'eye',
      title: t('Keep the screen on'),
      text: t('The screen does not go dark while the app is open at the counter.'),
      done: awake || !wakeLockSupported(),
      action: wakeLockSupported() ? (
        <Switch label={t('Keep the screen on')} on={awake} onChange={setKeepAwake} />
      ) : (
        <span className="small muted">{t('Not on this browser')}</span>
      ),
    },
    {
      id: 'battery',
      icon: 'power',
      title: t('Turn off battery saver for the browser'),
      text: t('Android: Settings › Apps › Chrome › Battery › Unrestricted. Keep the phone on the charger during shop hours.'),
      done: s.battery,
      action: <Tick on={s.battery} onChange={(v) => tick('battery', v)} />,
    },
    {
      id: 'home',
      icon: 'shop',
      title: t('Add Momu Partner to the home screen'),
      text: t('Chrome menu ⋮ › Add to Home screen (iPhone: Share › Add to Home Screen). It opens like an app.'),
      done: s.home,
      action: <Tick on={s.home} onChange={(v) => tick('home', v)} />,
    },
  ];

  return (
    <section className="stack">
      <Link to="/more" className="back">
        <Icon name="back" size={18} /> {t('More')}
      </Link>
      <div className="page-head">
        <h2>{t('Set up this device')}</h2>
        <span className={done === total ? 'pill status-ready' : 'pill'}>
          {t('{done} of {total} done', { done, total })}
        </span>
      </div>
      <p className="muted">{t('Do this once on every phone or computer that takes orders.')}</p>
      <div className="progress" aria-hidden>
        <span style={{ width: `${(done / total) * 100}%` }} />
      </div>
      <div className="card list">
        {steps.map((st) => (
          <div key={st.id} className="item-row setup-step">
            <span className={st.done ? 'set-icon on' : 'set-icon'}>
              <Icon name={st.done ? 'check' : st.icon} />
            </span>
            <span className="grow">
              <strong className="block">{st.title}</strong>
              <span className="small muted">{st.text}</span>
            </span>
            {st.action}
          </div>
        ))}
      </div>
    </section>
  );
}

function Tick({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className={on ? 'btn small done-btn' : 'btn small'} onClick={() => onChange(!on)}>
      {on ? (
        <>
          <Icon name="check" size={16} /> {t('Done')}
        </>
      ) : (
        t('Mark done')
      )}
    </button>
  );
}
