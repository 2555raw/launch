import type { Metadata } from 'next'
import { Stats } from '@/components/pages/Stats'

export const metadata: Metadata = {
  title: 'Statistics',
  description: 'Robinhood Chain statistics: blocks, block time, gas, volume by exchange and the pools that pay the most fees.',
  alternates: { canonical: '/stats' },
}

export default function Page() {
  return <Stats />
}
