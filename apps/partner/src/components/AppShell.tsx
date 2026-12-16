import { useMemo } from 'react';
import { NavLink, Outlet } from 'react-router';
import { clockText } from '@momu/shared';
import { unlockSound, useNewOrderAlert, useSoundReady, useWakeLock } from '../alerts';
import { errorText, IS_DEMO } from '../api';
import { DemoBar } from './DemoBar';
import { t } from '../i18n';
import { useNewVersion } from '../useNewVersion';
import { useMe, useOrders, useUpdateStatus } from '../queries';
import { Icon, type IconName } from './icons';
import { Switch, clock } from './ui';

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/orders', label: 'Orders', icon: 'orders' },
  { to: '/menu', label: 'Menu', icon: 'menu' },
  { to: '/earnings', label: 'Earnings', icon: 'rupee' },
  { to: '/more', label: 'More', icon: 'more' },
];

/**
 * Frame around every logged-in screen. Tablet and computer (the main screens in a shop): a dark
 * menu on the left with the shop and its Open/Closed switch. Phone: a top bar and tabs at the bottom.
 */
export function AppShell() {
  const me = useMe();
  const status = useUpdateStatus();
  const shop = me.data;
  const openCount = shop?.openOrders ?? 0;
  // The active list is asked for here too (same cache as the Orders screen), so a new order
  // rings on every screen, not only on Orders.
  const active = useOrders('active');
  const newOrders = useMemo(
    () => (active.data ?? []).filter((o) => o.status === 'placed').map((o) => ({ id: o.id, orderNo: o.orderNo })),
    [active.data],
  );
  useNewOrderAlert(newOrders);
  useWakeLock();
  const soundOn = useSoundReady();
  const newVersion = useNewVersion();

  const openSwitch = shop && (
    <label className={shop.isOpen ? 'open-toggle on' : 'open-toggle'}>
      <span className="open-dot" />
      <span className="open-text">
        <strong>{t(shop.isOpen ? 'Open' : 'Closed')}</strong>
        <span>{t(shop.isOpen ? 'Taking orders' : 'Not taking orders')}</span>
      </span>
      <Switch
        label={t('Shop open')}
        on={shop.isOpen}
        disabled={status.isPending}
        onChange={(isOpen) => status.mutate({ isOpen })}
      />
    </label>
  );

  return (
    <div className="shell">
      <aside className="side">
        <div className="side-brand">
          <span className="logo-mark" aria-hidden>
            M
          </span>
          <span className="brand">
            Momu <span>Partner</span>
          </span>
        </div>
        {shop && (
          <div className="side-shop">
            <span className="shop-avatar" aria-hidden>
              <Icon name="shop" size={20} />
            </span>
            <span className="grow">
              <strong className="ellipsis block">{shop.name}</strong>
              <span className="small">{t(shop.staffRole === 'owner' ? 'Owner' : 'Staff')}</span>
            </span>
          </div>
        )}
        <nav className="nav" aria-label="Main">
          {TABS.map((tab) => (
            <NavLink key={tab.to} to={tab.to} className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}>
              <span className="nav-icon">
                <Icon name={tab.icon} size={22} />
                {tab.to === '/orders' && openCount > 0 && <span className="badge">{openCount}</span>}
              </span>
              <span>{t(tab.label)}</span>
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">{openSwitch}</div>
      </aside>

      {/* Phone only: the shop and its switch at the top. */}
      <header className="topbar">
        <div className="topbar-title">
          <span className="brand">
            Momu <span>Partner</span>
          </span>
          {shop && <span className="shop-name">{shop.name}</span>}
        </div>
        {openSwitch}
      </header>

      <main className="content">
        {IS_DEMO && <DemoBar />}
        {newVersion && (
          <div className="banner row gap update-bar" role="status">
            <Icon name="info" />
            <span className="grow">{t('A new version of Momu Partner is ready.')}</span>
            <button className="btn small primary" onClick={() => window.location.reload()}>
              {t('Reload')}
            </button>
          </div>
        )}
        {!soundOn && !IS_DEMO && (
          <button className="banner amber row gap sound-off" onClick={() => void unlockSound(true)}>
            <Icon name="bell" />
            <span className="grow">
              <b>{t('Order sound is off.')}</b> {t('Tap here to turn it on.')}
            </span>
          </button>
        )}
        {newOrders.length > 0 && (
          <p className="banner new-order row gap" role="alert">
            <Icon name="bell" />
            <span>
              <b>{newOrders.length === 1 ? t('1 new order') : t('{n} new orders', { n: newOrders.length })}</b>
              {t(': accept or reject to stop the ring')}
            </span>
          </p>
        )}
        {status.error && <p className="error-box">{errorText(status.error)}</p>}
        {shop && !shop.isOpen && (
          <p className="banner red row gap">
            <Icon name="power" />{' '}
            <span>
              {t("Closed: students can't order from you right now.")}
              {shop.openTime &&
                shop.closeTime &&
                t(' Your hours: {open} to {close}.', { open: clockText(shop.openTime), close: clockText(shop.closeTime) })}
            </span>
          </p>
        )}
        {shop?.busy && (
          <p className="banner amber row gap">
            <Icon name="fire" />
            <span>
              {t('Busy mode: +{n} min on delivery time until {time}', { n: shop.busy.extraMin, time: clock(shop.busy.until) })}
            </span>
          </p>
        )}
        <Outlet />
      </main>
    </div>
  );
}
