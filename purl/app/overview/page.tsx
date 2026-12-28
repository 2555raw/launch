import type { Metadata } from 'next'
import { Hero } from '@/components/landing/Hero'
import { DepthSection } from '@/components/landing/DepthSection'
import { CirclesSection } from '@/components/landing/CirclesSection'
import { StocksSection } from '@/components/landing/StocksSection'
import { CanCannot } from '@/components/landing/CanCannot'

export const metadata: Metadata = {
  title: 'How it works',
  description: 'How a PURL weave spreads one deposit across many Uniswap v3 price steps on Robinhood Chain, with live depth and stock tokens.',
  alternates: { canonical: '/overview' },
}

export default function Overview() {
  return (
    <div className="pb-10">
      <Hero />
      <DepthSection />
      <StocksSection />
      <CirclesSection />
      <CanCannot />
    </div>
  )
}
