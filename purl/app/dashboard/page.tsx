import type { Metadata } from 'next'
import { Dashboard } from '@/components/dash/Dashboard'

export const metadata: Metadata = {
  title: 'Dashboard',
  description: 'Robinhood Chain right now: ETH price, volume, liquidity, fees, gas and every listed coin, plus what your wallet has working in Uniswap v3.',
  alternates: { canonical: '/dashboard' },
}

export default function Page() {
  return <Dashboard />
}
