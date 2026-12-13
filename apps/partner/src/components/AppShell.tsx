import { NavLink, Outlet } from 'react-router';
import { errorText, IS_DEMO } from '../api';
import { DemoBar } from './DemoBar';
import { useMe, useUpdateStatus } from '../queries';
import { Switch, clock } from './ui';

const TABS = [
  { to: '/orders', label: 'Orders', icon: '🧾' },
  { to: '/menu', label: 'Menu', icon: '🍽️' },
  { to: '/earnings', label: 'Earnings', icon: '₹' },
  { to: '/more', label: 'More', icon: '☰' },
];

/** Frame around every logged-in screen: header with the Open/Closed switch, and the tabs. */
export function AppShell() {
  const me = useMe();
  const status = useUpdateStatus();
  const shop = me.data;
  const openCount = shop?.openOrders ?? 0;

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-title">
          <span className="brand">
            Momu <span>Partner</span>
          </span>
          {shop && <span className="shop-name">{shop.name}</span>}
        </div>
        {shop && (
          <div className="open-toggle">
            <span>{shop.isOpen ? 'Open' : 'Closed'}</span>
            <Switch
              label="Shop open"
              on={shop.isOpen}
              disabled={status.isPending}
              onChange={(isOpen) => status.mutate({ isOpen })}
            />
          </div>
        )}
      </header>

      {/* Phone: bar at the bottom. Laptop/tablet: menu on the left (see index.css). */}
      <nav className="nav">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}>
            <span className="nav-icon">{t.icon}</span>
            <span>{t.label}</span>
            {t.to === '/orders' && openCount > 0 && <span className="badge">{openCount}</span>}
          </NavLink>
        ))}
      </nav>

      <main className="content">
        {IS_DEMO && <DemoBar />}
        {status.error && <p className="error-box">{errorText(status.error)}</p>}
        {shop && !shop.isOpen && <p className="banner">Closed: students can't order from you right now.</p>}
        {shop?.busy && (
          <p className="banner amber">
            Busy mode: +{shop.busy.extraMin} min on delivery time until {clock(shop.busy.until)}
          </p>
        )}
        <Outlet />
      </main>
    </div>
  );
}
