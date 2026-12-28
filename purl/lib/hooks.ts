'use client'
import { useQuery } from '@tanstack/react-query'
import type { ChainSnapshot, DepthSnapshot, MarketSnapshot } from './types'

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${r.status}`)
  return r.json()
}

export const useMarket = () =>
  useQuery({ queryKey: ['market'], queryFn: () => getJson<MarketSnapshot>('/api/market'), refetchInterval: 60_000, staleTime: 30_000 })

export const useChain = () =>
  useQuery({ queryKey: ['chain'], queryFn: () => getJson<ChainSnapshot>('/api/chain'), refetchInterval: 6_000, staleTime: 4_000 })

export const useDepth = (range: number, n = 40, pool?: string) =>
  useQuery({
    queryKey: ['depth', pool ?? 'eth', range, n],
    queryFn: () => getJson<DepthSnapshot>(`/api/depth?range=${range}&n=${n}${pool ? `&pool=${pool}` : ''}`),
    refetchInterval: 60_000,
    staleTime: 45_000,
    placeholderData: (prev) => prev,
  })
