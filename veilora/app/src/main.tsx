import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { WagmiProvider } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nProvider } from './i18n';
import { wagmiConfig } from './wallet/wagmi';
import Landing from './pages/Landing';
import './styles/global.css';

// The app pulls in the RAILGUN engine and its WebAssembly; the landing page never loads it.
const AppShell = lazy(() => import('./pages/app/AppShell'));
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <WagmiProvider config={wagmiConfig}>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/app/*" element={<Suspense fallback={<div className="boot" />}><AppShell /></Suspense>} />
              <Route path="*" element={<Landing />} />
            </Routes>
          </BrowserRouter>
        </QueryClientProvider>
      </WagmiProvider>
    </I18nProvider>
  </StrictMode>,
);
