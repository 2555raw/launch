import type { Metadata } from 'next'
import { Launch } from '@/components/pages/Launch'

export const metadata: Metadata = {
  title: 'Launch a pool',
  description: 'Open a new Uniswap v3 pool for any token on Robinhood Chain against USDG or ETH, set its starting price, then weave its first liquidity.',
  alternates: { canonical: '/launch' },
}

export default function Page() {
  return <Launch />
}
