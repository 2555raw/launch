import type { Metadata } from 'next'
import { CoinView } from '@/components/coin/CoinView'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  return { title: 'Chart and swap', description: 'Live candles and an instant Uniswap swap for this asset on Robinhood Chain.', alternates: { canonical: `/coin/${id}` }, robots: { index: false } }
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <CoinView id={id} />
}
