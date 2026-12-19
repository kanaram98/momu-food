import { Link } from 'react-router';
import { clockText, formatINR } from '@momu/shared';
import { logout } from '../api';
import { Icon } from '../components/icons';
import { LangSwitch, t } from '../i18n';
import { ErrorBox, Spinner } from '../components/ui';
import { useMe } from '../queries';

/** Shop-More: shop details, status settings and log out. */
export function MorePage() {
  const me = useMe();

  if (me.isPending) return <Spinner />;
  if (me.error) return <ErrorBox error={me.error} />;
  const s = me.data;

  return (
    <section className="stack">
      <h2>{t('More')}</h2>
      <div className="shop-hero">
        <span className="shop-avatar big" aria-hidden>
          <Icon name="shop" size={30} />
        </span>
        <div className="grow">
          <strong className="hero-name">{s.name}</strong>
          <span className="small block">{s.addressText}</span>
          <span className="small block">{t('You are logged in as the {role}.', { role: t(s.staffRole) })}</span>
        </div>
      </div>
      <div className="facts">
        <div className="stat">
          <strong>{formatINR(s.packagingPaise)}</strong>
          <span>{t('Packaging per order')}</span>
        </div>
        <div className="stat">
          <strong>{t('{n} min', { n: s.avgPrepMin })}</strong>
          <span>{t('Usual cooking time')}</span>
        </div>
        <div className="stat">
          <strong>{s.openTime && s.closeTime ? `${clockText(s.openTime)}–${clockText(s.closeTime)}` : t('Not set')}</strong>
          <span>{t('Opening hours')}</span>
        </div>
        <div className="stat">
          <strong>{s.maxOpenOrders ?? t('No limit')}</strong>
          <span>{t('Most orders at one time')}</span>
        </div>
      </div>
      <div className="card row gap wrap">
        <div className="grow">
          <strong className="block">{t('Language / भाषा')}</strong>
          <span className="small muted">{t('Hindi or English, on this device')}</span>
        </div>
        <LangSwitch />
      </div>
      <div className="card list">
        <Link to="/status" className="item-row link-row">
          <span className="set-icon">
            <Icon name="gauge" />
          </span>
          <span className="grow">
            <strong className="block">{t('Shop status')}</strong>
            <span className="small muted">{t('Open or closed, busy mode and order limit')}</span>
          </span>
          <Icon name="right" />
        </Link>
        <Link to="/profile" className="item-row link-row">
          <span className="set-icon">
            <Icon name="clock" />
          </span>
          <span className="grow">
            <strong className="block">{t('Shop profile')}</strong>
            <span className="small muted">{t('Opening hours and usual cooking time')}</span>
          </span>
          <Icon name="right" />
        </Link>
        {s.staffRole === 'owner' && (
          <Link to="/staff" className="item-row link-row">
            <span className="set-icon">
              <Icon name="users" />
            </span>
            <span className="grow">
              <strong className="block">{t('Staff')}</strong>
              <span className="small muted">{t('Add or remove the phones of people who take orders')}</span>
            </span>
            <Icon name="right" />
          </Link>
        )}
        <Link to="/setup" className="item-row link-row">
          <span className="set-icon">
            <Icon name="bell" />
          </span>
          <span className="grow">
            <strong className="block">{t('Set up this device')}</strong>
            <span className="small muted">{t('Order sound, notifications, keep the screen on')}</span>
          </span>
          <Icon name="right" />
        </Link>
        <Link to="/help" className="item-row link-row">
          <span className="set-icon">
            <Icon name="help" />
          </span>
          <span className="grow">
            <strong className="block">{t('Help')}</strong>
            <span className="small muted">{t('Common questions and Report a problem')}</span>
          </span>
          <Icon name="right" />
        </Link>
      </div>
      <button className="btn danger" onClick={() => void logout()}>
        <Icon name="logout" /> {t('Log out')}
      </button>
    </section>
  );
}
