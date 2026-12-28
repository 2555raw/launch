import type { Metadata } from 'next'
import { Positions } from '@/components/positions/Positions'

export const metadata: Metadata = {
  title: 'Positions',
  description: 'Your Uniswap v3 positions on Robinhood Chain: value, range, uncollected fees. Collect or remove them from your wallet.',
  alternates: { canonical: '/positions' },
}

export default function Page() {
  return <Positions />
}
