import { createBrowserRouter, createMemoryRouter, Navigate, type RouteObject } from 'react-router';
import { getToken, IS_DEMO } from './api';
import { AppShell } from './components/AppShell';
import { EarningsPage } from './pages/EarningsPage';
import { LoginPage } from './pages/LoginPage';
import { MenuPage } from './pages/MenuPage';
import { MorePage } from './pages/MorePage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { OrdersPage } from './pages/OrdersPage';
import { StatusPage } from './pages/StatusPage';

/** Screens that need a login: without a saved token, go to /login. */
function RequireLogin() {
  return getToken() ? <AppShell /> : <Navigate to="/login" replace />;
}

const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireLogin />,
    children: [
      { index: true, element: <Navigate to="/orders" replace /> },
      { path: 'orders', element: <OrdersPage /> },
      { path: 'orders/:id', element: <OrderDetailPage /> },
      { path: 'menu', element: <MenuPage /> },
      { path: 'earnings', element: <EarningsPage /> },
      { path: 'more', element: <MorePage /> },
      { path: 'status', element: <StatusPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
];

// The demo runs inside a claude.ai page, where the address bar can't hold app paths,
// so it keeps the current screen in memory instead.
export const router = IS_DEMO
  ? createMemoryRouter(routes, { initialEntries: ['/orders'] })
  : createBrowserRouter(routes);
