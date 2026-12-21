import { lazy, Suspense, useEffect } from 'react'
import { Box } from '@mui/material'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { EarlyGate } from './components/EarlyGate'
import { t } from './theme/tokens'
import { Nav } from './components/Nav'
import { Footer } from './components/Footer'
import { WalletDialog } from './components/wallet/WalletButton'
import { TabBar } from './components/TabBar'
import { StatusBar } from './components/StatusBar'
import { InstallSheet } from './components/InstallSheet'
import { DueBuys } from './components/DueBuys'
import { Landing } from './landing/Landing'

const AssetsPage = lazy(() => import('./pages/AssetsPage'))
const IssuersPage = lazy(() => import('./pages/IssuersPage'))
const PortfolioPage = lazy(() => import('./pages/PortfolioPage'))
const AutoInvestPage = lazy(() => import('./pages/AutoInvestPage'))
const VaultsPage = lazy(() => import('./pages/VaultsPage'))
const OrdersPage = lazy(() => import('./pages/OrdersPage'))
const AgentPage = lazy(() => import('./pages/AgentPage'))
const StockPoolsPage = lazy(() => import('./pages/StockPoolsPage'))
const IndexPage = lazy(() => import('./pages/IndexPage'))
const StockPage = lazy(() => import('./pages/StockPage'))
const IndexCreatePage = lazy(() => import('./pages/IndexCreatePage'))
const IndexViewPage = lazy(() => import('./pages/IndexViewPage'))
const CommunityIndexesPage = lazy(() => import('./pages/CommunityIndexesPage'))
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'))
const AppPage = lazy(() => import('./pages/AppPage'))
const WatchlistPage = lazy(() => import('./pages/WatchlistPage'))
import { ErrorBoundary } from './components/ErrorBoundary'
import { PageSkeleton } from './components/Skeleton'
import { AlertWatcher } from './components/AlertWatcher'
const DocsPage = lazy(() => import('./pages/DocsPage'))
const LegalPage = lazy(() => import('./pages/LegalPage'))
const QuantumPage = lazy(() => import('./pages/QuantumPage'))
const DeployIndexPage = lazy(() => import('./pages/DeployIndexPage'))
const QuantumVaultPage = lazy(() => import('./pages/QuantumVaultPage'))
const PqWalletDemoPage = lazy(() => import('./pages/PqWalletDemoPage'))
const DeployVaultPage = lazy(() => import('./pages/DeployVaultPage'))
const ContractsPage = lazy(() => import('./pages/ContractsPage'))
const ChangelogPage = lazy(() => import('./pages/ChangelogPage'))
const TokenPage = lazy(() => import('./pages/TokenPage'))
const PerpsPage = lazy(() => import('./pages/PerpsPage'))
const PerpTradePage = lazy(() => import('./pages/PerpTradePage'))
const LaunchPage = lazy(() => import('./pages/LaunchPage'))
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
        '&::before': { content: '""', position: 'absolute', left: '50%', top: -320, width: 1100, height: 640, transform: 'translateX(-50%)', background: 'radial-gradient(50% 50%, rgba(176,123,87,.10) 0%, rgba(0,0,0,0) 100%)', opacity: 1, transition: 'opacity .3s cubic-bezier(0.25, 0.8, 0.25, 1)' },
      }}
    />
  )
}

// One title per route, for tabs, history, sharing and search results.
const TITLES: [string, string][] = [
  ['/assets', 'Markets'],
  ['/perps', 'Long and short'],
  ['/launch', 'Launchpad'],
  ['/issuers', 'Issuers'],
  ['/rwa-baskets/discover', 'Discover Baskets'],
  ['/rwa-baskets', 'Baskets'],
  ['/pools', 'Stock Pools'],
  ['/portfolio', 'Portfolio'],
  ['/auto-invest', 'Auto-Invest'],
  ['/index', 'Index'],
  ['/index/create', 'Make your own index'],
  ['/index/community', 'Community indexes'],
  ['/notifications', 'Notifications'],
  ['/app', 'The Baoqi app'],
  ['/watchlist', 'Watchlist'],
  ['/vaults', 'Vaults'],
  ['/orders', 'Orders'],
  ['/agent', 'Agent'],
  ['/docs', 'Docs'],
  ['/quantum', 'Quantum security'],
  ['/quantum/vault', 'Quantum Vault'],
  ['/quantum/testnet', 'Post-quantum wallet demo'],
  ['/deploy/vault', 'Deploy the Quantum Vault'],
  ['/contracts', 'Verify the smart contracts'],
  ['/deploy/index', 'Deploy Index'],
  ['/changelog', 'What’s new'],
  ['/token', '$BAOQI'],
  ['/terms', 'Terms of Service'],
  ['/privacy', 'Privacy Policy'],
]
const BASE_TITLE = 'Baoqi: Chinese stocks and commodities onchain'
function RouteTitle() {
  const { pathname } = useLocation()
  useEffect(() => {
    const hit = TITLES.find(([p]) => pathname === p || pathname.startsWith(p + '/'))
    document.title = hit ? `${hit[1]} · Baoqi` : BASE_TITLE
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
            <Route path="/rwa-baskets" element={<Navigate to="/index" replace />} />
            <Route path="/rwa-baskets/discover" element={<Navigate to="/index" replace />} />
            <Route path="/rwa-pools" element={<Navigate to="/pools" replace />} />
            <Route path="/pools" element={<EarlyGate path="/pools"><StockPoolsPage /></EarlyGate>} />
            <Route path="/private-markets" element={<Navigate to="/assets" replace />} />
            <Route path="/lend" element={<Navigate to="/index" replace />} />
            <Route path="/portfolio" element={<PortfolioPage />} />
            <Route path="/auto-invest" element={<EarlyGate path="/auto-invest"><AutoInvestPage /></EarlyGate>} />
            <Route path="/index" element={<EarlyGate path="/index"><IndexPage /></EarlyGate>} />
            <Route path="/index/create" element={<IndexCreatePage />} />
            <Route path="/index/community" element={<CommunityIndexesPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/app" element={<AppPage />} />
            <Route path="/watchlist" element={<WatchlistPage />} />
            <Route path="/index/:chain/:address" element={<EarlyGate path="/index/create"><IndexViewPage /></EarlyGate>} />
            <Route path="/vaults" element={<EarlyGate path="/vaults"><VaultsPage /></EarlyGate>} />
            <Route path="/orders" element={<EarlyGate path="/orders"><OrdersPage /></EarlyGate>} />
            <Route path="/agent" element={<EarlyGate path="/agent"><AgentPage /></EarlyGate>} />
            <Route path="/docs" element={<DocsPage />} />
            <Route path="/quantum" element={<QuantumPage />} />
            <Route path="/quantum/vault" element={<QuantumVaultPage />} />
            <Route path="/quantum/testnet" element={<PqWalletDemoPage />} />
            <Route path="/changelog" element={<ChangelogPage />} />
            <Route path="/token" element={<TokenPage />} />
            <Route path="/terms" element={<LegalPage kind="terms" />} />
            <Route path="/privacy" element={<LegalPage kind="privacy" />} />
            <Route path="/agent/without-you" element={<Navigate to="/" replace />} />
          <Route path="/auto-invest/without-you" element={<Navigate to="/" replace />} />
          <Route path="/copy" element={<Navigate to="/" replace />} />
          <Route path="/deploy/agent" element={<Navigate to="/" replace />} />
          <Route path="/deploy/auto-invest" element={<Navigate to="/" replace />} />
          <Route path="/deploy/index" element={<DeployIndexPage />} />
          <Route path="/deploy/vault" element={<DeployVaultPage />} />
          <Route path="/deploy/index/:chainKey" element={<Navigate to="/deploy/index" replace />} />
          <Route path="/contracts" element={<ContractsPage />} />
          <Route path="/deploy/lend" element={<Navigate to="/" replace />} />
          <Route path="/deploy/leverage" element={<Navigate to="/" replace />} />
          <Route path="/deploy/orders" element={<Navigate to="/" replace />} />
          <Route path="/deploy/vaults" element={<Navigate to="/" replace />} />
          <Route path="/gift" element={<Navigate to="/" replace />} />
          <Route path="/gift/claim" element={<Navigate to="/" replace />} />
          <Route path="/launch" element={<LaunchPage />} />
          <Route path="/perps" element={<PerpsPage />} />
          <Route path="/perps/:ticker" element={<PerpTradePage />} />
          <Route path="/league" element={<Navigate to="/" replace />} />
          <Route path="/lend/markets" element={<Navigate to="/" replace />} />
          <Route path="/lend/term" element={<Navigate to="/" replace />} />
          <Route path="/leverage" element={<Navigate to="/perps" replace />} />
          <Route path="/options" element={<Navigate to="/" replace />} />
          <Route path="/orders/without-you" element={<Navigate to="/" replace />} />
          <Route path="/share" element={<Navigate to="/" replace />} />
          <Route path="/solana" element={<Navigate to="/" replace />} />
          <Route path="/strategies" element={<Navigate to="/" replace />} />
          <Route path="/vaults/without-you" element={<Navigate to="/" replace />} />
          <Route path="/yield" element={<Navigate to="/" replace />} />
          <Route path="/earn/idle" element={<Navigate to="/" replace />} />
          <Route path="/index/auto-invest" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
        </ErrorBoundary>
      </Box>
      <Footer />
      <StatusBar />
      <TabBar />
      <InstallSheet />
      <AlertWatcher />
      <DueBuys />
      <WalletDialog />
    </>
  )
}
