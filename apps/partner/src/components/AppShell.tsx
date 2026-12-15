import { NavLink, Outlet } from 'react-router';
import { errorText, IS_DEMO } from '../api';
import { DemoBar } from './DemoBar';
import { useMe, useUpdateStatus } from '../queries';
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

  const openSwitch = shop && (
    <label className={shop.isOpen ? 'open-toggle on' : 'open-toggle'}>
      <span className="open-dot" />
      <span className="open-text">
        <strong>{shop.isOpen ? 'Open' : 'Closed'}</strong>
        <span>{shop.isOpen ? 'Taking orders' : 'Not taking orders'}</span>
      </span>
      <Switch
        label="Shop open"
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
              <span className="small">{shop.staffRole === 'owner' ? 'Owner' : 'Staff'}</span>
            </span>
          </div>
        )}
        <nav className="nav" aria-label="Main">
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to} className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}>
              <span className="nav-icon">
                <Icon name={t.icon} size={22} />
                {t.to === '/orders' && openCount > 0 && <span className="badge">{openCount}</span>}
              </span>
              <span>{t.label}</span>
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
        {status.error && <p className="error-box">{errorText(status.error)}</p>}
        {shop && !shop.isOpen && (
          <p className="banner red row gap">
            <Icon name="power" /> <span>Closed: students can't order from you right now.</span>
          </p>
        )}
        {shop?.busy && (
          <p className="banner amber row gap">
            <Icon name="fire" />
            <span>
              Busy mode: +{shop.busy.extraMin} min on delivery time until {clock(shop.busy.until)}
            </span>
          </p>
        )}
        <Outlet />
      </main>
    </div>
  );
}
