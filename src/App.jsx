import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { defaultClient } from './api/defaultClient';
import { BottomNav } from './components/BottomNav';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Skeleton } from './components/States';
import { VaadaWatcher } from './components/VaadaWatcher';
import { ClientContext } from './context/contexts';
import { SettingsProvider } from './context/SettingsProvider';
import { PHONE, useMediaQuery } from './hooks/useMediaQuery';
import { whenIdle } from './lib/idle';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';

// The landing page ships in the main bundle; the others load on demand.
const loadCoinPage = () => import('./pages/CoinPage');
const loadPortfolioPage = () => import('./pages/PortfolioPage');
const CoinPage = lazy(loadCoinPage);
const PortfolioPage = lazy(loadPortfolioPage);

function Pages() {
  const { pathname } = useLocation();

  // Fetch the other pages' code in idle time, so the first tap on them is instant.
  useEffect(
    () =>
      whenIdle(() => {
        // A failed prefetch is harmless: the real navigation retries the import.
        loadCoinPage().catch(() => {});
        loadPortfolioPage().catch(() => {});
      }),
    [],
  );

  return (
    <main>
      <VaadaWatcher />
      <ErrorBoundary key={pathname}>
        <Suspense fallback={<Skeleton label="Loading page" />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/coin/:coinId" element={<CoinPage />} />
            <Route path="/portfolio" element={<PortfolioPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </main>
  );
}

function PhoneNav() {
  return useMediaQuery(PHONE) ? <BottomNav /> : null;
}

export default function App({ client = defaultClient }) {
  return (
    <ClientContext.Provider value={client}>
      <SettingsProvider>
        <BrowserRouter>
          <Header />
          <Pages />
          <footer className="footer muted">
            Data provided by{' '}
            <a href="https://www.coingecko.com" target="_blank" rel="noreferrer noopener">CoinGecko</a>. Live
            prices from{' '}
            <a href="https://www.binance.com" target="_blank" rel="noreferrer noopener">Binance</a>. Not financial
            advice.
          </footer>
          <PhoneNav />
        </BrowserRouter>
      </SettingsProvider>
    </ClientContext.Provider>
  );
}
