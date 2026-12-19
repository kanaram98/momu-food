import type { ReactNode } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { getToken } from './api';
import { AppShell } from './components/AppShell';
import { ErrorBox, Spinner } from './components/ui';
import { AccountPage } from './pages/AccountPage';
import { AddressesPage } from './pages/AddressesPage';
import { CartPage } from './pages/CartPage';
import { CreditPage } from './pages/CreditPage';
import { DeleteAccountPage } from './pages/DeleteAccountPage';
import { HelpPage } from './pages/HelpPage';
import { HomePage } from './pages/HomePage';
import { LegalPage } from './pages/LegalPage';
import { LoginPage } from './pages/LoginPage';
import { OrderPage } from './pages/OrderPage';
import { OrdersPage } from './pages/OrdersPage';
import { ReceiptPage } from './pages/ReceiptPage';
import { ShopPage } from './pages/ShopPage';
import { WelcomePage } from './pages/WelcomePage';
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

const loadAddressForm = async () => ({
  Component: (await import('./pages/AddressFormPage')).AddressFormPage,
});

const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  // Terms and Privacy Policy: open without a login (linked from the first-time profile).
  { path: '/terms', element: <LegalPage kind="terms" /> },
  { path: '/privacy', element: <LegalPage kind="privacy" /> },
  {
    path: '/welcome',
    element: (
      <RequireLogin>
        <WelcomePage />
      </RequireLogin>
    ),
  },
  {
    element: (
      <RequireLogin>
        <SetupDone />
      </RequireLogin>
    ),
    children: [
      { index: true, element: <HomePage /> },
      { path: 'shops/:id', element: <ShopPage /> },
      { path: 'cart', element: <CartPage /> },
      { path: 'orders', element: <OrdersPage /> },
      { path: 'orders/:id', element: <OrderPage /> },
      { path: 'orders/:id/receipt', element: <ReceiptPage /> },
      { path: 'account', element: <AccountPage /> },
      { path: 'account/delete', element: <DeleteAccountPage /> },
      { path: 'credit', element: <CreditPage /> },
      { path: 'help', element: <HelpPage /> },
      { path: 'addresses', element: <AddressesPage /> },
      // The map (Leaflet) is downloaded only when this screen opens, so the rest of the app stays small.
      { path: 'addresses/new', lazy: loadAddressForm },
      { path: 'addresses/:id', lazy: loadAddressForm },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
];

export const router = createBrowserRouter(routes);
