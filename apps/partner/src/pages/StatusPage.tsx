import { Link } from 'react-router';
import { errorText } from '../api';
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
        ← More
      </Link>
      <h2>Shop status</h2>

      <div className="card row between">
        <div>
          <strong>{s.isOpen ? 'Open' : 'Closed'}</strong>
          <p className="muted small">
            {s.isOpen ? 'Students can order from you now.' : 'Students see your shop greyed out.'}
          </p>
        </div>
        <Switch label="Shop open" on={s.isOpen} onChange={(isOpen) => update.mutate({ isOpen })} />
      </div>

      <div className="card stack">
        <strong>Busy mode</strong>
        <p className="muted small">Students see a longer delivery time. Use it instead of rejecting orders.</p>
        <p className="small">{s.busy ? `Busy: +${s.busy.extraMin} min until ${clock(s.busy.until)}` : 'Busy mode is off.'}</p>
        <p className="label">Add to cooking time</p>
        <div className="pills">
          {EXTRAS.map((m) => (
            <button
              key={m}
              className={busyExtra === m ? 'pill-btn on' : 'pill-btn'}
              onClick={() => update.mutate(m === 0 ? { busyExtraMin: 0 } : { busyExtraMin: m, busyForMin: 60 })}
            >
              {m === 0 ? 'Off' : `+${m} min`}
            </button>
          ))}
        </div>
        {busyExtra !== 0 && (
          <>
            <p className="label">For how long (from now)</p>
            <div className="pills">
              {SPANS.map((m) => (
                <button key={m} className="pill-btn" onClick={() => update.mutate({ busyExtraMin: busyExtra, busyForMin: m })}>
                  {m < 60 ? `${m} min` : `${m / 60} hour${m > 60 ? 's' : ''}`}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="card row between">
        <div>
          <strong>Most orders at one time</strong>
          <p className="muted small">When this many are open, new orders wait until you finish one.</p>
        </div>
        <div className="stepper">
          <button
            aria-label="Fewer"
            onClick={() =>
              update.mutate({ maxOpenOrders: s.maxOpenOrders && s.maxOpenOrders > 1 ? s.maxOpenOrders - 1 : null })
            }
          >
            −
          </button>
          <span>{s.maxOpenOrders ?? 'No limit'}</span>
          <button
            aria-label="More"
            onClick={() => update.mutate({ maxOpenOrders: Math.min(50, (s.maxOpenOrders ?? 0) + 1) })}
          >
            +
          </button>
        </div>
      </div>
      {update.error && <p className="error-box">{errorText(update.error)}</p>}
    </section>
  );
}
