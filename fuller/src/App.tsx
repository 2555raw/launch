import { Component, Suspense, lazy, useEffect, type ReactNode } from 'react'
import { Box, Button, Typography } from '@mui/material'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { DARK_PAGES, NIGHT, gutter, t } from './theme/tokens'
import { Bt } from './theme/styles'
import { T, tr } from './lib/i18n'
import { BAR, StatusBar } from './components/StatusBar'
import { Footer, Header, SIDE, Sidebar, Tabs, isApp } from './components/Header'
import { WalletDialog } from './components/Wallet'
import { PageSkeleton } from './components/Skeleton'
import { marketOf } from './lib/aster'
const Landing = lazy(() => import('./landing/Landing'))

const MarketsPage = lazy(() => import('./pages/MarketsPage'))
const TradePage = lazy(() => import('./pages/TradePage'))
const LaunchPage = lazy(() => import('./pages/LaunchPage'))
const TokenPage = lazy(() => import('./pages/TokenPage'))
const SpotPage = lazy(() => import('./pages/SpotPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const XenetraPage = lazy(() => import('./pages/XenetraPage'))
const SwapPage = lazy(() => import('./pages/SwapPage'))
const ChatPage = lazy(() => import('./pages/ChatPage'))
const DocsPage = lazy(() => import('./pages/DocsPage'))
const TermsPage = lazy(() => import('./pages/TermsPage'))
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'))
const QuantumPage = lazy(() => import('./pages/QuantumPage'))

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <Box role="alert" sx={{ px: gutter, py: 12 }}><Typography sx={{ mb: 2, fontSize: 18 }}><T en="This page could not load." zh="页面无法加载。" /></Typography><Button onClick={() => location.reload()} sx={Bt}><T en="Reload" zh="重新加载" /></Button></Box>
  }
}

const TITLES: Record<string, string> = { '/chat': tr('Private AI chat', '私密 AI 对话'), '/markets': tr('Markets', '市场'), '/launch': tr('Launchpad', '发行平台'), '/about': tr('How it works', '说明'), '/shares': tr('Buy shares', '买股票'), '/xenetra': '$XENETRA', '/swap': tr('Swap', '兑换'), '/bridge': tr('Bridge', '跨链'), '/send': tr('Send', '发送'), '/docs': tr('Docs', '文档'), '/terms': tr('Terms', '条款'), '/privacy': tr('Privacy', '隐私') }
export default function App() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
    const m = marketOf(pathname.split('/trade/')[1])
    const title = m ? tr(m.name, m.zh) : TITLES[pathname]
    document.title = title ? `Xenetra. ${title}` : tr('Xenetra. Private AI chat, post-quantum sealed', 'Xenetra 先拓. 私密 AI 对话，抗量子加密封存')
  }, [pathname, hash])
  if (pathname === '/') return (
    <>
      <Suspense fallback={<Box sx={{ minHeight: '100svh', background: '#02081A' }} />}><Landing /></Suspense>
      <WalletDialog />
    </>
  )
  if (pathname === '/chat') return <Boundary><Suspense fallback={<Box sx={{ minHeight: '100svh', background: '#02081A' }} />}><ChatPage /></Suspense></Boundary>
  return (
    <>
      <Header />
      <Sidebar />
      <Box sx={{ ...(DARK_PAGES.has(pathname) ? { ...NIGHT, background: t.color.page } : {}), pl: { md: isApp(pathname) ? `${SIDE}px` : 0 }, display: 'flex', flexDirection: 'column', minHeight: '100dvh', pb: { md: isApp(pathname) ? `${BAR}px` : 0 } }}>
      <Box component="main" sx={{ flex: 1 }}>
        <Boundary key={pathname}>
          <Suspense fallback={<PageSkeleton />}>
            <Routes>
              <Route path="/markets" element={<MarketsPage />} />
              <Route path="/trade/:ticker" element={<TradePage />} />
              <Route path="/launch" element={<LaunchPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/token/:address" element={<TokenPage />} />
              <Route path="/shares" element={<SpotPage />} />
              <Route path="/xenetra" element={<XenetraPage />} />
              <Route path="/fuller" element={<Navigate to="/xenetra" replace />} />
              <Route path="/swap" element={<SwapPage />} />
              <Route path="/bridge" element={<SwapPage />} />
              <Route path="/send" element={<SwapPage />} />
              <Route path="/quantum" element={<QuantumPage />} />
              <Route path="/docs" element={<DocsPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </Boundary>
      </Box>
      <Footer />
      </Box>
      <StatusBar />
      <Tabs />
      <WalletDialog />
    </>
  )
}
