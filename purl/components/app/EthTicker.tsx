'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ETH_USDG_POOL, poolAbi, publicClient } from '@/lib/chain'
import { useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'

/** ETH price straight from the ETH/USDG Uniswap v3 pool on Robinhood Chain (WETH is token0). */
async function ethPrice() {
  const s = (await publicClient.readContract({ address: ETH_USDG_POOL, abi: poolAbi, functionName: 'slot0' })) as readonly [bigint, ...unknown[]]
  const sp = Number(s[0]) / 2 ** 96
  return sp * sp * 1e12
}

/** A quiet ticker: the price ticks green or red for a moment when it moves, then settles back. */
export function EthTicker() {
  const { L } = useLang()
  const q = useQuery({ queryKey: ['eth-ticker'], queryFn: ethPrice, refetchInterval: 4_000, staleTime: 3_000 })
  const m = useMarket()
  const change = m.data?.coins.find((c) => c.id === 'eth')?.change['24h'] ?? null
  const [tick, setTick] = useState<'up' | 'down' | null>(null)
  const prev = useRef<number | null>(null)
  useEffect(() => {
    const p = q.data
    if (p == null) return
    const last = prev.current
    prev.current = p
    if (last == null || Math.abs(p - last) < 1e-9) return
    setTick(p > last ? 'up' : 'down')
    const t = setTimeout(() => setTick(null), 1200)
    return () => clearTimeout(t)
  }, [q.data])
  const priceColor = tick === 'up' ? 'text-[#4ade80]' : tick === 'down' ? 'text-[#f87171]' : 'text-cream/90'
  return (
    <Link href="/coin/eth" className="group flex shrink-0 items-center gap-2" title={L('ETH price on Robinhood Chain', 'Robinhood Chain 上的 ETH 价格')}>
      <img src="/logos/eth.svg" alt="" width={12} height={12} className="h-3 w-3 opacity-80 grayscale transition group-hover:opacity-100 group-hover:grayscale-0" />
      <span className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-mute">ETH</span>
      <span className={`num text-[11.5px] font-medium tabular-nums transition-colors duration-700 ${priceColor}`}>
        {q.data != null ? `$${q.data.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
      </span>
      {change != null && (
        <span className={`num text-[10.5px] tabular-nums ${change >= 0 ? 'text-[#4ade80]/80' : 'text-[#f87171]/80'}`}>
          {change >= 0 ? '+' : ''}
          {change.toFixed(2)}%
        </span>
      )}
    </Link>
  )
}
