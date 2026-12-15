import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import { ThemeProvider } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { theme } from './theme/mui'
import { THEME_CSS } from './theme/tokens'
import { WalletProvider } from './components/wallet/WalletProvider'
import App from './App'
import { loadLogoPack } from './lib/logos'
import { registerServiceWorker } from './lib/pwa'
import { refreshPush } from './lib/push'
import './index.css'
import { startTranslator } from './lib/translate'
import { initSecureStore } from './lib/secureStore'

// The hosted preview runs from a sub-path, so it uses hash routing; production uses clean URLs.
const Router = import.meta.env.VITE_HASH_ROUTER === '1' ? HashRouter : BrowserRouter

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } } })

startTranslator()

// Both palettes as CSS variables; MUI puts the active scheme's class (light or dark) on <html>.
const themeStyle = document.createElement('style')
themeStyle.textContent = THEME_CSS
document.head.appendChild(themeStyle)

const render = () =>
  createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme} defaultMode="light" modeStorageKey="assetra-theme">
        <CssBaseline />
        <WalletProvider>
          <Router>
            <App />
          </Router>
        </WalletProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
)

// The encrypted store opens before the first paint, so private settings are there when pages read them.
const secure = Promise.race([initSecureStore(), new Promise((r) => setTimeout(r, 1500))])
// The hosted preview carries its logos in one packed file; load it before the first paint.
if (import.meta.env.VITE_LOGO_PACK === '1') Promise.all([loadLogoPack(), secure]).finally(render)
else secure.finally(render)
registerServiceWorker()
void secure.then(() => refreshPush()).catch(() => {})
