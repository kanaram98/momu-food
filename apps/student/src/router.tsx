import type { ComponentType, ReactNode } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { getToken } from './api';
import { AppShell } from './components/AppShell';
import { ErrorBox, Spinner } from './components/ui';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { useProfile } from './queries';

/** Screens that need a login: without a saved token, go to /login. */
function RequireLogin({ children }: { children: ReactNode }) {
  return getToken() ? children : <Navigate to="/login" replace />;
}

/** The app itself once the first-time profile is done (doc 01 S-AUTH-03); else the Welcome screen. */
function SetupDone() {
  const profile = useProfile();
  if (profile.isPending) return <Spinner />;
  if (profile.error) return <ErrorBox error={profile.error} />;
  return profile.data.needsSetup ? <Navigate to="/welcome" replace /> : <AppShell />;
}

/*
 * Speed on slow mobile data: only Home and Login are in the first download.
 * Every other screen is its own small file, downloaded the first time it opens
 * (the map screen also brings Leaflet). While it downloads, the old screen stays.
 */
type Loader = () => Promise<{ Component: ComponentType }>;
const screen =
  <M,>(load: () => Promise<M>, pick: (m: M) => ComponentType): Loader =>
  () =>
    load().then((m) => ({ Component: pick(m) }));

const pages = {
  shop: screen(() => import('./pages/ShopPage'), (m) => m.ShopPage),
  cart: screen(() => import('./pages/CartPage'), (m) => m.CartPage),
  orders: screen(() => import('./pages/OrdersPage'), (m) => m.OrdersPage),
  order: screen(() => import('./pages/OrderPage'), (m) => m.OrderPage),
  receipt: screen(() => import('./pages/ReceiptPage'), (m) => m.ReceiptPage),
  account: screen(() => import('./pages/AccountPage'), (m) => m.AccountPage),
  credit: screen(() => import('./pages/CreditPage'), (m) => m.CreditPage),
  deleteAccount: screen(() => import('./pages/DeleteAccountPage'), (m) => m.DeleteAccountPage),
  help: screen(() => import('./pages/HelpPage'), (m) => m.HelpPage),
  addresses: screen(() => import('./pages/AddressesPage'), (m) => m.AddressesPage),
  addressForm: screen(() => import('./pages/AddressFormPage'), (m) => m.AddressFormPage),
  welcome: screen(
    () => import('./pages/WelcomePage'),
    (m) =>
      function Welcome() {
        return (
          <RequireLogin>
            <m.WelcomePage />
          </RequireLogin>
        );
      },
  ),
  terms: screen(
    () => import('./pages/LegalPage'),
    (m) =>
      function Terms() {
        return <m.LegalPage kind="terms" />;
      },
  ),
  privacy: screen(
    () => import('./pages/LegalPage'),
    (m) =>
      function Privacy() {
        return <m.LegalPage kind="privacy" />;
      },
  ),
};

/**
 * After the first screen is up and the phone is idle, quietly download the screens
 * a student usually opens next, so those taps feel instant. Skipped on Data Saver / 2G.
 */
export function preloadLikelyScreens() {
  const conn = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') return;
  const run = () => {
    for (const load of [pages.shop, pages.cart, pages.order, pages.orders, pages.account]) void load().catch(() => {});
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 2500);
}

const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  // Terms and Privacy Policy: open without a login (linked from the first-time profile).
  { path: '/terms', lazy: pages.terms, hydrateFallbackElement: <Spinner /> },
  { path: '/privacy', lazy: pages.privacy, hydrateFallbackElement: <Spinner /> },
  { path: '/welcome', lazy: pages.welcome, hydrateFallbackElement: <Spinner /> },
  {
    element: (
      <RequireLogin>
        <SetupDone />
      </RequireLogin>
    ),
    hydrateFallbackElement: <Spinner />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'shops/:id', lazy: pages.shop },
      { path: 'cart', lazy: pages.cart },
      { path: 'orders', lazy: pages.orders },
      { path: 'orders/:id', lazy: pages.order },
      { path: 'orders/:id/receipt', lazy: pages.receipt },
      { path: 'account', lazy: pages.account },
      { path: 'account/delete', lazy: pages.deleteAccount },
      { path: 'credit', lazy: pages.credit },
      { path: 'help', lazy: pages.help },
      { path: 'addresses', lazy: pages.addresses },
      { path: 'addresses/new', lazy: pages.addressForm },
      { path: 'addresses/:id', lazy: pages.addressForm },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
];

export const router = createBrowserRouter(routes);
