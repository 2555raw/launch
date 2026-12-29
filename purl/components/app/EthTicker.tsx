'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ETH_USDG_POOL, poolAbi, publicClient } from '@/lib/chain'
import { useLang } from '@/lib/i18n'

/** ETH price straight from the ETH/USDG Uniswap v3 pool on Robinhood Chain (WETH is token0). */
async function ethPrice() {
  const s = (await publicClient.readContract({ address: ETH_USDG_POOL, abi: poolAbi, functionName: 'slot0' })) as readonly [bigint, ...unknown[]]
  const sp = Number(s[0]) / 2 ** 96
  return sp * sp * 1e12
}

export function EthTicker() {
  const { L } = useLang()
  const q = useQuery({ queryKey: ['eth-ticker'], queryFn: ethPrice, refetchInterval: 4_000, staleTime: 3_000 })
  const [flash, setFlash] = useState<'up' | 'down' | null>(null)
  const [trend, setTrend] = useState<'up' | 'down' | null>(null)
  const prev = useRef<number | null>(null)
  useEffect(() => {
    const p = q.data
    if (p == null) return
    const last = prev.current
    prev.current = p
    if (last == null || Math.abs(p - last) < 1e-9) return
    const d = p > last ? 'up' : 'down'
    setFlash(d)
    setTrend(d)
    const t = setTimeout(() => setFlash(null), 900)
    return () => clearTimeout(t)
  }, [q.data])
  const color = trend === 'up' ? 'text-[#22c55e]' : trend === 'down' ? 'text-[#ef4444]' : 'text-cream'
  const bg = flash === 'up' ? 'bg-[#22c55e]/15' : flash === 'down' ? 'bg-[#ef4444]/15' : 'bg-transparent'
  return (
    <Link
      href="/coin/eth"
      className={`flex shrink-0 items-center gap-1.5 rounded-md px-1.5 py-0.5 transition-colors duration-500 ${bg}`}
      title={L('ETH price on Robinhood Chain', 'Robinhood Chain 上的 ETH 价格')}
    >
      <img src="/logos/eth.svg" alt="" width={14} height={14} className="h-3.5 w-3.5" />
      <span className="font-semibold text-cream/80">ETH</span>
      <span className={`num font-semibold tabular-nums transition-colors duration-500 ${color}`}>
        {q.data != null ? `$${q.data.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
      </span>
      {trend && <span className={`text-[9px] ${color}`}>{trend === 'up' ? '▲' : '▼'}</span>}
    </Link>
  )
}
