import type { Metadata } from 'next'
import { CirclesPage } from '@/components/pages/CirclesPage'

export const metadata: Metadata = {
  title: 'Circles',
  description: 'Circles let up to 32 members pledge the liquidity positions they already own and rank by what is inside them. Opening with the circle contract.',
  alternates: { canonical: '/circles' },
}

export default function Page() {
  return <CirclesPage />
}
