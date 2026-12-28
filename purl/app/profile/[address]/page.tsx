import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isAddress } from 'viem'
import { Profile } from '@/components/pages/Profile'

type P = { params: Promise<{ address: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { address } = await params
  return { title: `${address.slice(0, 6)}…${address.slice(-4)}`, description: 'Wallet profile on Robinhood Chain: balances, activity and Uniswap v3 positions.', robots: { index: false } }
}

export default async function Page({ params }: P) {
  const { address } = await params
  if (!isAddress(address)) notFound()
  return <Profile address={address} />
}
