import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useCart } from '../cart';
import { useAddressInUse } from '../queries';
import { CartBar } from './cart';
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
  const { pathname } = useLocation();
  const cart = useCart();
  const showCartBar = !!cart && (pathname === '/' || pathname.startsWith('/shops/'));

  return (
    <div className={showCartBar ? 'shell with-cart' : 'shell'}>
      <header className="topbar">
        <span className="brand">
          Momu <span>Foods</span>
        </span>
        {/* Doc 01 S-ADDR-02: the address in use; tap to switch or add. */}
        <Link to={a ? '/addresses' : '/addresses/new?back=/'} className="deliver-to">
          <span className="deliver-label">Deliver to</span>
          <span className="deliver-line">
            {address.isPending ? '…' : a ? `${LABEL_TEXT[a.label]} · ${a.addressLine}` : 'Add an address'} ▾
          </span>
        </Link>
      </header>

      <main className="content">
        <Outlet />
      </main>

      {showCartBar && <CartBar />}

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
