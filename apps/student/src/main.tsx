import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { setOnLoggedOut } from './api';
import { forgetSavedData, registerServiceWorker } from './pwa';
import { preloadLikelyScreens, router } from './router';
import './index.css';

// Remembers API answers and refreshes them; shared by every screen.
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true } },
});

// When the login ends: forget the old student's data and show the login screen.
setOnLoggedOut(() => {
  queryClient.clear();
  forgetSavedData();
  void router.navigate('/login', { replace: true });
});

// Installable app: works offline and shows order alerts (doc 01 S-APP-01, 02).
registerServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);

// Once the first screen is up, fetch the next likely screens in the background.
preloadLikelyScreens();
