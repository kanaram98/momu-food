import { useState } from 'react';
import { Link } from 'react-router';
import { useInstall, useOnline } from '../pwa';
import { useProfile } from '../queries';
import { Icon } from './icons';

/** No internet: say so, and that the last saved orders can still be seen (S-APP-02). */
export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <p className="banner dark row gap" role="status">
      <Icon name="wifiOff" />
      <span>
        You’re offline. You can still see your orders and delivery code; ordering needs internet.
      </span>
    </p>
  );
}

/** A paused account can look around but not order (S-AUTH-05). */
export function PausedBanner() {
  const profile = useProfile();
  if (profile.data?.status !== 'paused') return null;
  return (
    <Link to="/account" className="banner amber row gap">
      <Icon name="lock" />
      <span className="grow">
        <b>Your account is paused.</b> You can’t order right now. Tap to see why.
      </span>
      <Icon name="right" size={18} />
    </Link>
  );
}

/** "Add Momu to your home screen" (S-APP-01): the install button, or the iPhone steps. */
export function InstallBanner() {
  const install = useInstall();
  const [steps, setSteps] = useState(false);
  if (!install.show) return null;
  return (
    <div className="install-card">
      <span className="install-logo" aria-hidden>
        M
      </span>
      <div className="grow stack tight">
        <strong>Get the Momu app</strong>
        {steps ? (
          <span className="small">
            Tap <Icon name="share" size={15} /> <b>Share</b> at the bottom of Safari, then{' '}
            <b>Add to Home Screen</b>.
          </span>
        ) : (
          <span className="small">
            Opens faster, works with a weak signal, and sends order alerts.
          </span>
        )}
      </div>
      {install.ios ? (
        !steps && (
          <button type="button" className="btn small accent" onClick={() => setSteps(true)}>
            How?
          </button>
        )
      ) : (
        <button type="button" className="btn small accent" onClick={() => void install.install()}>
          <Icon name="download" size={16} /> Install
        </button>
      )}
      <button type="button" className="icon-btn light" aria-label="Not now" onClick={install.hide}>
        <Icon name="x" size={18} />
      </button>
    </div>
  );
}
