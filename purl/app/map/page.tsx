import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DepthMap } from '@/components/pages/DepthMap'

export const metadata: Metadata = {
  title: 'Depth map',
  description: 'See where the money rests in any Uniswap v3 pool on Robinhood Chain, slice by slice of price, read live from the pool.',
  alternates: { canonical: '/map' },
}

export default function Page() {
  return (
    <Suspense>
      <DepthMap />
    </Suspense>
  )
}
