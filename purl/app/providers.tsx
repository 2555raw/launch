'use client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { LangProvider } from '@/lib/i18n'
import { WalletProvider } from '@/lib/wallet'
import { ThemeProvider } from '@/lib/theme'
import { Telemetry } from '@/components/app/Telemetry'

export function Providers({ children }: { children: ReactNode }) {
  const [qc] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 2, refetchOnWindowFocus: false } } }))
  return (
    <QueryClientProvider client={qc}>
      <LangProvider>
        <ThemeProvider>
          <WalletProvider>
            <Telemetry />
            {children}
          </WalletProvider>
        </ThemeProvider>
      </LangProvider>
    </QueryClientProvider>
  )
}
