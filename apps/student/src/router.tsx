import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { getToken } from './api';
import { AppShell } from './components/AppShell';
import { AccountPage } from './pages/AccountPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { OrdersPage } from './pages/OrdersPage';
import { ShopPage } from './pages/ShopPage';

/** Screens that need a login: without a saved token, go to /login. */
function RequireLogin() {
  return getToken() ? <AppShell /> : <Navigate to="/login" replace />;
}

const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireLogin />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'shops/:id', element: <ShopPage /> },
      { path: 'orders', element: <OrdersPage /> },
      { path: 'account', element: <AccountPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
];

export const router = createBrowserRouter(routes);
