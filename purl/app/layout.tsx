import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/inter-tight'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import './globals.css'
import { Providers } from './providers'
import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { LangModal } from '@/components/LangModal'
import { WalletNotice } from '@/components/WalletNotice'
import { SITE_DESC, SITE_NAME, SITE_URL } from '@/lib/site'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'PURL · Knit liquidity into price on Robinhood Chain', template: '%s · PURL' },
  description: SITE_DESC,
  applicationName: SITE_NAME,
  keywords: ['Robinhood Chain', 'Uniswap v3', 'liquidity', 'range orders', 'DeFi', 'tokenized stocks', 'ETH', 'USDG'],
  alternates: { canonical: '/' },
  openGraph: { type: 'website', siteName: SITE_NAME, title: 'PURL · Knit liquidity into price', description: SITE_DESC, url: SITE_URL, images: [{ url: '/og.png', width: 1200, height: 630, alt: 'PURL' }] },
  twitter: { card: 'summary_large_image', title: 'PURL · Knit liquidity into price', description: SITE_DESC, images: ['/og.png'] },
  icons: { icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/icon-192.png', sizes: '192x192', type: 'image/png' }], apple: '/apple-touch-icon.png' },
  manifest: '/manifest.webmanifest',
}

export const viewport: Viewport = { themeColor: '#0e090a', width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <Header />
          <main id="main">{children}</main>
          <Footer />
          <LangModal />
          <WalletNotice />
        </Providers>
      </body>
    </html>
  )
}
