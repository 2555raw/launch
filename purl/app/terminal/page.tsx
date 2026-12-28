import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Terminal } from '@/components/terminal/Terminal'

export const metadata: Metadata = {
  title: 'Terminal',
  description: 'Build a weave: split one deposit into many Uniswap v3 price steps on Robinhood Chain and sign it in one transaction.',
  alternates: { canonical: '/terminal' },
}

export default function Page() {
  return (
    <Suspense>
      <Terminal />
    </Suspense>
  )
}
