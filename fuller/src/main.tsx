import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ThemeProvider } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { theme } from './theme/mui'
import { THEME_CSS } from './theme/tokens'
import { WalletProvider } from './components/WalletProvider'
import { initSecureStore } from './lib/secureStore'
import './lib/install'
import App from './App'
import './index.css'

const style = document.createElement('style')
style.textContent = THEME_CSS
document.head.appendChild(style)
const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } } })

// The encrypted store opens first, so a saved trading key is there when the trade page reads it.
void Promise.race([initSecureStore(), new Promise((r) => setTimeout(r, 1500))]).finally(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <WalletProvider><BrowserRouter><App /></BrowserRouter></WalletProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </StrictMode>,
  ),
)
