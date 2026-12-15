import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useCart } from '../cart';
import { useAddressInUse, useProfile } from '../queries';
import { InstallBanner, OfflineBanner, PausedBanner } from './AppBanners';
import { CartBar } from './cart';
import { Icon, type IconName } from './icons';
import { LABEL_TEXT } from './ui';

const TABS: { to: string; label: string; icon: IconName; end: boolean }[] = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/orders', label: 'Orders', icon: 'orders', end: false },
  { to: '/account', label: 'Account', icon: 'user', end: false },
];

/** Frame around every logged-in screen: the address in use at the top, the tabs at the bottom. */
export function AppShell() {
  const address = useAddressInUse();
  const profile = useProfile();
  const a = address.data;
  const { pathname } = useLocation();
  const cart = useCart();
  const showCartBar = !!cart && (pathname === '/' || pathname.startsWith('/shops/'));
  const initial = profile.data?.name?.trim().charAt(0).toUpperCase() || '?';

  return (
    <div className={showCartBar ? 'shell with-cart' : 'shell'}>
      <header className="topbar">
        {/* Doc 01 S-ADDR-02: the address in use; tap to switch or add. */}
        <Link to={a ? '/addresses' : '/addresses/new?back=/'} className="deliver-to">
          <Icon name="pin" size={22} className="deliver-pin" />
          <span className="deliver-text">
            <span className="deliver-label">
              {address.isPending ? 'Delivering to' : a ? LABEL_TEXT[a.label] : 'Add an address'}
              <Icon name="down" size={16} />
            </span>
            <span className="deliver-line">
              {address.isPending ? '…' : a ? a.addressLine : 'Tap to set where the rider meets you'}
            </span>
          </span>
        </Link>
        <Link to="/account" className="avatar" aria-label="Account">
          {initial}
        </Link>
      </header>

      <main className="content">
        <div className="app-banners">
          <OfflineBanner />
          <PausedBanner />
          {pathname === '/' && <InstallBanner />}
        </div>
        <Outlet />
      </main>

      {showCartBar && <CartBar />}

      <nav className="nav" aria-label="Main">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}
          >
            <span className="nav-icon">
              <Icon name={t.icon} size={22} />
            </span>
            <span>{t.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
