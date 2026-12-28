import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Markets } from '@/components/markets/Markets'

export const metadata: Metadata = {
  title: 'Markets',
  description: 'Every listed coin and Robinhood stock token on Robinhood Chain: price, change, volume, liquidity and the pools behind them.',
  alternates: { canonical: '/markets' },
}

export default function Page() {
  return (
    <Suspense>
      <Markets />
    </Suspense>
  )
}
