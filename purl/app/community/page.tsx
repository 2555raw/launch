import type { Metadata } from 'next'
import { Community } from '@/components/community/Community'

export const metadata: Metadata = {
  title: 'Community',
  description: 'The global room for Robinhood Chain: live swaps made on PURL, posts and wallet profiles.',
  alternates: { canonical: '/community' },
}

export default function Page() {
  return <Community />
}
