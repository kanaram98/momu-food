import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { setOnLoggedOut } from './api';
import { LangRoot } from './i18n';
import { router } from './router';
import './index.css';

// Remembers API answers and refreshes them; shared by every screen.
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true } },
});

// When the login ends: forget the old shop's data and show the login screen.
setOnLoggedOut(() => {
  queryClient.clear();
  void router.navigate('/login', { replace: true });
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <LangRoot>
        <RouterProvider router={router} />
      </LangRoot>
    </QueryClientProvider>
  </StrictMode>,
);
