import { useState } from 'react';
import { errorText } from '../api';
import { turnOnAlerts, usePushState } from '../push';
import { Icon } from './icons';

/** After placing an order: "Get an alert when your food is on the way" (S-APP-01). */
export function PushPrompt() {
  const push = usePushState();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!push.available || push.permission !== 'default' || push.dismissed) return null;

  return (
    <div className="card push-card">
      <span className="info-icon accent">
        <Icon name="bell" />
      </span>
      <div className="grow stack tight">
        <strong>Get order alerts</strong>
        <span className="small muted">
          We’ll tell you when the shop accepts and when the rider is at your pin.
        </span>
        {error && <span className="small out-text">{error}</span>}
        <div className="row gap">
          <button
            type="button"
            className="btn primary small"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                push.setPermission(await turnOnAlerts(push.publicKey!));
              } catch (e) {
                setError(errorText(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            Turn on alerts
          </button>
          <button type="button" className="btn link small" onClick={push.dismiss}>
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
