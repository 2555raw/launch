import { lazy, Suspense, useEffect } from 'react'
import { Box } from '@mui/material'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { EarlyGate } from './components/EarlyGate'
import { t } from './theme/tokens'
import { Nav } from './components/Nav'
import { Footer } from './components/Footer'
import { WalletDialog } from './components/wallet/WalletButton'
import { TabBar } from './components/TabBar'
import { InstallSheet } from './components/InstallSheet'
import { Landing } from './landing/Landing'

const AssetsPage = lazy(() => import('./pages/AssetsPage'))
const IssuersPage = lazy(() => import('./pages/IssuersPage'))
const PoolsPage = lazy(() => import('./pages/PoolsPage'))
const PortfolioPage = lazy(() => import('./pages/PortfolioPage'))
const AssetYieldPage = lazy(() => import('./pages/AssetYieldPage'))
const StockPage = lazy(() => import('./pages/StockPage'))
const AppPage = lazy(() => import('./pages/AppPage'))
const WatchlistPage = lazy(() => import('./pages/WatchlistPage'))
import { ErrorBoundary } from './components/ErrorBoundary'
import { PageSkeleton } from './components/Skeleton'
import { AlertWatcher } from './components/AlertWatcher'
const DocsPage = lazy(() => import('./pages/DocsPage'))
const LegalPage = lazy(() => import('./pages/LegalPage'))
const QuantumPage = lazy(() => import('./pages/QuantumPage'))
const ChangelogPage = lazy(() => import('./pages/ChangelogPage'))
const OrdersPage = lazy(() => import('./pages/OrdersPage'))
const DeployOrdersPage = lazy(() => import('./pages/DeployOrdersPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

function BgLayer() {
  return (
    <Box
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: -1,
        pointerEvents: 'none',
        overflow: 'hidden',
        background: t.color.page,
        transition: 'background .3s cubic-bezier(0.25, 0.8, 0.25, 1)',
        '&::before': { content: '""', position: 'absolute', left: '50%', top: -320, width: 1100, height: 640, transform: 'translateX(-50%)', background: 'radial-gradient(50% 50%, rgba(90,138,245,.10) 0%, rgba(0,0,0,0) 100%)', opacity: 1, transition: 'opacity .3s cubic-bezier(0.25, 0.8, 0.25, 1)' },
      }}
    />
  )
}

// One title per route, for tabs, history, sharing and search results.
const TITLES: [string, string][] = [
  ['/assets', 'Markets'],
  ['/issuers', 'Issuers'],
  ['/rwa-baskets/discover', 'Discover Baskets'],
  ['/rwa-baskets', 'Baskets'],
  ['/rwa-pools', 'Tokenized Pools'],
  ['/pools', 'Stock Pools'],
  ['/yield', 'Asset Yield'],
  ['/launch', 'Launchpad'],
  ['/private-markets', 'Private Markets'],
  ['/lend', 'Lend and Borrow'],
  ['/portfolio', 'Portfolio'],
  ['/auto-invest/without-you', 'Auto-Invest without you'],
  ['/auto-invest', 'Auto-Invest'],
  ['/deploy/auto-invest', 'Deploy Auto-Invest'],
  ['/index', 'Index'],
  ['/lend/markets', 'Stock Lend'],
  ['/deploy/lend', 'Deploy Stock Lend'],
  ['/leverage', 'Leverage'],
  ['/deploy/leverage', 'Deploy Leverage'],
  ['/deploy/index', 'Deploy an Index'],
  ['/solana', 'Solana baskets'],
  ['/orders/without-you', 'Orders without you'],
  ['/deploy/orders', 'Deploy Orders without you'],
  ['/vaults/without-you', 'Vaults without you'],
  ['/deploy/vaults', 'Deploy Vaults without you'],
  ['/agent/without-you', 'Agent without you'],
  ['/deploy/agent', 'Deploy Agent without you'],
  ['/index/create', 'Make your own index'],
  ['/index/community', 'Community indexes'],
  ['/gift', 'Gift a stock'],
  ['/lend/term', 'Term loans'],
  ['/options', 'Stock options'],
  ['/notifications', 'Notifications'],
  ['/app', 'The Assetria app'],
  ['/earn/idle', 'Yield on idle USDG'],
  ['/gift/claim', 'A gift for you'],
  ['/share', 'Share cards'],
  ['/watchlist', 'Watchlist'],
  ['/index/auto-invest', 'Auto-Invest into any index'],
  ['/league', 'Index league'],
  ['/copy', 'Copy a wallet'],
  ['/vaults', 'Vaults'],
  ['/strategies', 'Strategies'],
  ['/orders', 'Limit orders'],
  ['/agent', 'Agent'],
  ['/docs', 'Docs'],
  ['/quantum', 'Quantum security'],
  ['/changelog', 'What’s new'],
  ['/terms', 'Terms of Service'],
  ['/privacy', 'Privacy Policy'],
]
const BASE_TITLE = 'Assetria: one marketplace for tokenized assets'
function RouteTitle() {
  const { pathname } = useLocation()
  useEffect(() => {
    const hit = TITLES.find(([p]) => pathname === p || pathname.startsWith(p + '/'))
    document.title = hit ? `${hit[1]} · Assetria` : BASE_TITLE
  }, [pathname])
  return null
}

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0 })
  }, [pathname, hash])
  return null
}

export default function App() {
  const { pathname } = useLocation()
  return (
    <>
      <BgLayer />
      <ScrollToTop />
      <RouteTitle />
      <Nav />
      <Box component="main">
        <ErrorBoundary resetKey={pathname}>
        <Suspense fallback={<PageSkeleton />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/assets" element={<AssetsPage />} />
            <Route path="/assets/:ticker" element={<EarlyGate path="/stock"><StockPage /></EarlyGate>} />
            <Route path="/issuers" element={<IssuersPage />} />
            <Route path="/rwa-baskets" element={<Navigate to="/assets" replace />} />
            <Route path="/rwa-baskets/discover" element={<Navigate to="/assets" replace />} />
            <Route path="/rwa-pools" element={<PoolsPage />} />
            <Route path="/pools" element={<Navigate to="/assets" replace />} />
            <Route path="/yield" element={<EarlyGate path="/yield"><AssetYieldPage /></EarlyGate>} />
            <Route path="/launch" element={<Navigate to="/assets" replace />} />
            <Route path="/private-markets" element={<Navigate to="/assets" replace />} />
            <Route path="/lend" element={<Navigate to="/assets" replace />} />
            <Route path="/portfolio" element={<PortfolioPage />} />
            <Route path="/auto-invest" element={<Navigate to="/assets" replace />} />
            <Route path="/auto-invest/without-you" element={<Navigate to="/assets" replace />} />
            <Route path="/deploy/auto-invest" element={<Navigate to="/assets" replace />} />
            <Route path="/index" element={<Navigate to="/assets" replace />} />
            <Route path="/index/create" element={<Navigate to="/assets" replace />} />
            <Route path="/index/auto-invest" element={<Navigate to="/assets" replace />} />
            <Route path="/index/community" element={<Navigate to="/assets" replace />} />
            <Route path="/gift" element={<Navigate to="/assets" replace />} />
            <Route path="/lend/term" element={<Navigate to="/assets" replace />} />
            <Route path="/options" element={<Navigate to="/assets" replace />} />
            <Route path="/notifications" element={<Navigate to="/assets" replace />} />
            <Route path="/app" element={<AppPage />} />
            <Route path="/earn/idle" element={<Navigate to="/assets" replace />} />
            <Route path="/gift/claim" element={<Navigate to="/assets" replace />} />
            <Route path="/share" element={<Navigate to="/assets" replace />} />
            <Route path="/watchlist" element={<WatchlistPage />} />
            <Route path="/league" element={<Navigate to="/assets" replace />} />
            <Route path="/index/:chain/:address" element={<Navigate to="/assets" replace />} />
            <Route path="/deploy/index" element={<Navigate to="/assets" replace />} />
            <Route path="/deploy/index/:chainKey" element={<Navigate to="/assets" replace />} />
            <Route path="/solana" element={<Navigate to="/assets" replace />} />
            <Route path="/orders/without-you" element={<Navigate to="/assets" replace />} />
            <Route path="/deploy/orders" element={<DeployOrdersPage />} />
            <Route path="/vaults/without-you" element={<Navigate to="/assets" replace />} />
            <Route path="/deploy/vaults" element={<Navigate to="/assets" replace />} />
            <Route path="/agent/without-you" element={<Navigate to="/assets" replace />} />
            <Route path="/deploy/agent" element={<Navigate to="/assets" replace />} />
            <Route path="/copy" element={<Navigate to="/assets" replace />} />
            <Route path="/lend/markets" element={<Navigate to="/assets" replace />} />
            <Route path="/deploy/lend" element={<Navigate to="/assets" replace />} />
            <Route path="/leverage" element={<Navigate to="/assets" replace />} />
            <Route path="/deploy/leverage" element={<Navigate to="/assets" replace />} />
            <Route path="/vaults" element={<Navigate to="/assets" replace />} />
            <Route path="/strategies" element={<Navigate to="/assets" replace />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/agent" element={<Navigate to="/assets" replace />} />
            <Route path="/docs" element={<DocsPage />} />
            <Route path="/quantum" element={<QuantumPage />} />
            <Route path="/changelog" element={<ChangelogPage />} />
            <Route path="/terms" element={<LegalPage kind="terms" />} />
            <Route path="/privacy" element={<LegalPage kind="privacy" />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
        </ErrorBoundary>
      </Box>
      <Footer />
      <TabBar />
      <InstallSheet />
      <AlertWatcher />
      <WalletDialog />
    </>
  )
}
