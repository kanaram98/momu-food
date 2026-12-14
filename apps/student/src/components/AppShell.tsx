import { NavLink, Outlet } from 'react-router';
import { useAddressInUse } from '../queries';
import { LABEL_TEXT } from './ui';

const TABS = [
  { to: '/', label: 'Home', icon: '🏠', end: true },
  { to: '/orders', label: 'Orders', icon: '🧾', end: false },
  { to: '/account', label: 'Account', icon: '👤', end: false },
];

/** Frame around every logged-in screen: the address in use at the top, the tabs at the bottom. */
export function AppShell() {
  const address = useAddressInUse();
  const a = address.data;

  return (
    <div className="shell">
      <header className="topbar">
        <span className="brand">
          Momu <span>Foods</span>
        </span>
        {/* Doc 01 S-ADDR-02: the address in use. Tapping it to switch or add comes in Phase S1. */}
        <div className="deliver-to">
          <span className="deliver-label">Deliver to</span>
          <span className="deliver-line">
            {address.isPending ? '…' : a ? `${LABEL_TEXT[a.label]} · ${a.addressLine}` : 'No address yet'}
          </span>
        </div>
      </header>

      <main className="content">
        <Outlet />
      </main>

      <nav className="nav">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}
          >
            <span className="nav-icon">{t.icon}</span>
            <span>{t.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
