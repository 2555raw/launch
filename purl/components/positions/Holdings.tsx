'use client'
import Link from 'next/link'
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { formatUnits, type Address } from 'viem'
import { erc20Abi, publicClient } from '@/lib/chain'
import { useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { fmtAmount, fmtPrice, fmtUsd } from '@/lib/format'
import { TokenIcon } from '../TokenIcon'

type Pnl = Record<string, { qty: number; avgCost: number | null; realized: number; trades: number; complete: boolean }>

/** Stocks and coins in the wallet, valued live, with gain or loss on what was bought through PURL. */
export function Holdings({ address }: { address: Address }) {
  const { L } = useLang()
  const m = useMarket()
  const coins = useMemo(() => m.data?.coins ?? [], [m.data])
  const tokens = useMemo(() => coins.filter((c) => c.id !== 'eth'), [coins])

  const bal = useQuery({
    queryKey: ['holdings', address, tokens.length],
    enabled: !!tokens.length,
    refetchInterval: 30_000,
    queryFn: async () => {
      const [eth, res, dec] = await Promise.all([
        publicClient.getBalance({ address }),
        publicClient.multicall({ allowFailure: true, contracts: tokens.map((c) => ({ address: c.id as Address, abi: erc20Abi, functionName: 'balanceOf' as const, args: [address] as const })) }),
        publicClient.multicall({ allowFailure: true, contracts: tokens.map((c) => ({ address: c.id as Address, abi: erc20Abi, functionName: 'decimals' as const })) }),
      ])
      const out = new Map<string, number>([['eth', Number(formatUnits(eth, 18))]])
      tokens.forEach((c, i) => {
        const b = res[i], d = dec[i]
        if (b.status === 'success' && d.status === 'success' && (b.result as bigint) > 0n) out.set(c.id, Number(formatUnits(b.result as bigint, Number(d.result))))
      })
      return out
    },
  })
  const pnl = useQuery({
    queryKey: ['pnl', address],
    refetchInterval: 60_000,
    queryFn: () => fetch(`/api/pnl?address=${address}`).then((r) => r.json()).then((j) => j.coins as Pnl),
  })

  const rows = useMemo(() => {
    if (!bal.data) return []
    return coins
      .filter((c) => (bal.data.get(c.id) ?? 0) > 0)
      .map((c) => {
        const amount = bal.data.get(c.id)!
        const value = amount * c.priceUsd
        const p = pnl.data?.[c.id]
        const tracked = p?.avgCost != null ? Math.min(amount, p.qty) : 0
        const unreal = p?.avgCost != null && tracked > 0 ? tracked * (c.priceUsd - p.avgCost) : null
        const pct = p?.avgCost ? (c.priceUsd / p.avgCost - 1) * 100 : null
        return { c, amount, value, p, unreal, pct }
      })
      .filter((r) => r.value >= 0.01)
      .sort((a, b) => b.value - a.value)
  }, [coins, bal.data, pnl.data])

  const total = rows.reduce((s, r) => s + r.value, 0)
  const unrealTotal = rows.reduce((s, r) => s + (r.unreal ?? 0), 0)
  const realTotal = Object.values(pnl.data ?? {}).reduce((s, p) => s + p.realized, 0)
  const tone = (v: number | null) => (v == null || Math.abs(v) < 0.005 ? 'text-mute' : v > 0 ? 'text-[#4ade80]' : 'text-[#f87171]')
  const signed = (v: number) => `${v >= 0 ? '+' : '−'}${fmtUsd(Math.abs(v))}`

  return (
    <section className="card mb-4 overflow-hidden p-0">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line px-5 py-4">
        <div>
          <h2 className="text-[11px] font-medium uppercase tracking-[0.12em] text-mute">{L('Holdings', '持仓资产')}</h2>
          <div className="num mt-1 text-[26px] font-medium tracking-[-0.02em] text-cream">{bal.data ? fmtUsd(total) : '—'}</div>
        </div>
        <dl className="flex gap-6 text-right">
          <div>
            <dt className="text-[10.5px] uppercase tracking-[0.1em] text-mute">{L('Unrealized P&L', '未实现盈亏')}</dt>
            <dd className={`num mt-0.5 text-[14px] font-medium ${tone(unrealTotal)}`}>{pnl.data ? signed(unrealTotal) : '—'}</dd>
          </div>
          <div>
            <dt className="text-[10.5px] uppercase tracking-[0.1em] text-mute">{L('Realized P&L', '已实现盈亏')}</dt>
            <dd className={`num mt-0.5 text-[14px] font-medium ${tone(realTotal)}`}>{pnl.data ? signed(realTotal) : '—'}</dd>
          </div>
        </dl>
      </div>
      {bal.isLoading || m.isLoading ? (
        <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <div key={i} className="h-11 animate-pulse rounded-lg bg-white/[0.03]" />)}</div>
      ) : !rows.length ? (
        <p className="px-5 py-8 text-center text-[13px] text-mute">{L('No stock tokens or coins in this wallet yet. Buy one from its chart page.', '这个钱包里还没有股票代币或币。去任意图表页买入吧。')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-[13px]">
            <thead>
              <tr className="text-left text-[10.5px] uppercase tracking-[0.1em] text-mute">
                <th className="px-5 py-2.5 font-medium">{L('Asset', '资产')}</th>
                <th className="px-3 py-2.5 text-right font-medium">{L('Balance', '数量')}</th>
                <th className="px-3 py-2.5 text-right font-medium">{L('Price', '价格')}</th>
                <th className="px-3 py-2.5 text-right font-medium">{L('Value', '价值')}</th>
                <th className="px-3 py-2.5 text-right font-medium">{L('Avg cost', '平均成本')}</th>
                <th className="px-5 py-2.5 text-right font-medium">{L('P&L', '盈亏')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ c, amount, value, p, unreal, pct }) => (
                <tr key={c.id} className="border-t border-line transition-colors hover:bg-white/[0.02]">
                  <td className="px-5 py-2.5">
                    <Link href={`/coin/${c.id}`} className="flex items-center gap-2.5">
                      <TokenIcon src={c.image ?? (c.id === 'eth' ? '/logos/eth.svg' : null)} symbol={c.symbol} size={24} />
                      <span>
                        <span className="block font-semibold text-cream">{c.symbol}</span>
                        <span className="block max-w-[180px] truncate text-[11px] text-mute">{c.name}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="num px-3 py-2.5 text-right text-cream/90">{fmtAmount(amount, 6)}</td>
                  <td className="num px-3 py-2.5 text-right text-cream/90">{fmtPrice(c.priceUsd)}</td>
                  <td className="num px-3 py-2.5 text-right font-medium text-cream">{fmtUsd(value)}</td>
                  <td className="num px-3 py-2.5 text-right text-mute">{p?.avgCost != null ? fmtPrice(p.avgCost) : '—'}</td>
                  <td className={`num px-5 py-2.5 text-right ${tone(unreal)}`}>
                    {unreal != null ? (
                      <>
                        {signed(unreal)} <span className="text-[11px] opacity-80">({pct! >= 0 ? '+' : ''}{pct!.toFixed(2)}%)</span>
                      </>
                    ) : (
                      <span className="text-dim">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="border-t border-line px-5 py-2.5 text-[11px] text-dim">
        {L('Gain or loss counts the swaps you made through PURL, at average cost. Tokens bought elsewhere show their value without it.', '盈亏按你通过 PURL 完成的兑换以平均成本计算。在别处买入的代币只显示价值。')}
      </p>
    </section>
  )
}
