'use client'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { isAddress, type Address } from 'viem'
import { publicClient } from './chain'
import { circlesAbi } from './circlesArtifact'
import { readPositions, positionUsd } from './positions'
import type { MarketSnapshot } from './types'

const ENV_ADDRESS = process.env.NEXT_PUBLIC_CIRCLES_ADDRESS ?? ''
const LOCAL_KEY = 'purl.circles'

/** The deployed circle contract: NEXT_PUBLIC_CIRCLES_ADDRESS, else the one this browser deployed. */
export function useCirclesAddress() {
  const [addr, setAddr] = useState<Address | null>(isAddress(ENV_ADDRESS) ? (ENV_ADDRESS as Address) : null)
  useEffect(() => {
    if (addr) return
    const saved = localStorage.getItem(LOCAL_KEY)
    if (saved && isAddress(saved)) setAddr(saved as Address)
  }, [addr])
  const remember = (a: Address) => {
    localStorage.setItem(LOCAL_KEY, a)
    setAddr(a)
  }
  return { address: addr, fromEnv: isAddress(ENV_ADDRESS), remember }
}

export type CirclesState = { counts: number[]; captains: Address[]; members: Address[][] }

export function useCirclesState(address: Address | null) {
  return useQuery({
    queryKey: ['circles', address],
    enabled: !!address,
    refetchInterval: 15_000,
    queryFn: async (): Promise<CirclesState> => {
      const ids = [0, 1, 2, 3, 4] as const
      const [counts, ...rest] = await Promise.all([
        publicClient.readContract({ address: address!, abi: circlesAbi, functionName: 'memberCounts' }),
        ...ids.map((i) => publicClient.readContract({ address: address!, abi: circlesAbi, functionName: 'captain', args: [i] })),
        ...ids.map((i) => publicClient.readContract({ address: address!, abi: circlesAbi, functionName: 'members', args: [i] })),
      ])
      return {
        counts: (counts as readonly number[]).map(Number),
        captains: rest.slice(0, 5) as Address[],
        members: (rest.slice(5) as unknown as readonly (readonly Address[])[]).map((m) => [...m]),
      }
    },
  })
}

export function useMyCircle(address: Address | null, me: Address | null) {
  return useQuery({
    queryKey: ['circle-of', address, me],
    enabled: !!address && !!me,
    refetchInterval: 15_000,
    queryFn: async () => {
      const [inCircle, circle] = await publicClient.readContract({ address: address!, abi: circlesAbi, functionName: 'circleOf', args: [me!] })
      return inCircle ? Number(circle) : null
    },
  })
}

/** USD inside the members' own Uniswap v3 positions: the circle's weight. */
export function useCircleWeight(members: Address[] | undefined, market?: MarketSnapshot) {
  return useQuery({
    queryKey: ['circle-weight', members?.join(','), !!market],
    enabled: !!members && members.length > 0 && !!market,
    staleTime: 60_000,
    queryFn: async () => {
      const all = await Promise.all(members!.map((m) => readPositions(m).catch(() => [])))
      return all.flat().filter((p) => p.liquidity > 0n).reduce((s, p) => s + positionUsd(p, market).value, 0)
    },
  })
}
