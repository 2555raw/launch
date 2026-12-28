'use client'
import { useMemo, useState } from 'react'
import { useChain, useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import type { Timeframe } from '@/lib/types'
import { fmtInt, fmtUsd } from '@/lib/format'
import { geckoPool } from '@/lib/chain'
import { PageHead } from '../PageHead'
import { Segmented } from '../Segmented'
import { StatCell } from '../dash/Dashboard'

const BAR = ['#d9dbe0', '#9ea2a9', '#f4f5f7', '#c0c3c9', '#6b6e75', '#3a3b3f', '#6f6264']

export function Stats() {
  const { L } = useLang()
  const [tf, setTf] = useState<Timeframe>('24h')
  const c = useChain()
  const m = useMarket()
  const d = m.data

  const byDex = useMemo(() => {
    const g = new Map<string, number>()
    for (const p of d?.pools ?? []) g.set(p.dexName, (g.get(p.dexName) ?? 0) + p.volume[tf])
    const list = [...g.entries()].sort((a, b) => b[1] - a[1])
    const total = list.reduce((s, x) => s + x[1], 0) || 1
    return list.map(([k, v]) => ({ k, v, pct: (v / total) * 100 }))
  }, [d, tf])

  const topFees = useMemo(
    () =>
      [...(d?.pools ?? [])]
        .filter((p) => p.feePct != null)
        .map((p) => ({ ...p, fees: (p.volume[tf] * p.feePct!) / 100 }))
        .sort((a, b) => b.fees - a.fees)
        .slice(0, 12),
    [d, tf],
  )

  const stockVol = d?.coins.filter((x) => x.isStock).reduce((s, x) => s + x.volume[tf], 0) ?? 0
  const coinVol = d?.coins.filter((x) => !x.isStock).reduce((s, x) => s + x.volume[tf], 0) ?? 0
  const share = stockVol + coinVol ? (stockVol / (stockVol + coinVol)) * 100 : 0
  const fees = c.data?.baseFees ?? []
  const fMax = Math.max(...fees, 0.000001)
  const fMin = Math.min(...fees, fMax)

  return (
    <div className="wrap">
      <PageHead
        title={L('Statistics', '统计')}
        sub={L('The chain and its markets, measured. Blocks and gas from Robinhood Chain, trading from GeckoTerminal.', '链与市场的量化数据。区块和 gas 来自 Robinhood Chain，交易数据来自 GeckoTerminal。')}
        right={<Segmented label={L('Timeframe', '时间范围')} value={tf} onChange={setTf} options={[{ value: '1h', label: '1h' }, { value: '6h', label: '6h' }, { value: '24h', label: '24h' }]} />}
      />
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4" aria-label={L('Chain', '链')}>
        <StatCell label={L('Latest block', '最新区块')} value={c.data ? fmtInt(c.data.block) : '—'} sub={c.data ? `${c.data.txCount} ${L('transactions in it', '笔交易')}` : '—'} />
        <StatCell label={L('Block time, last 1,000', '最近 1000 个区块的出块时间')} value={c.data?.blockTime ? `${c.data.blockTime.toFixed(3)}s` : '—'} sub={c.data?.blockTime ? `${fmtInt(3600 / c.data.blockTime)} ${L('blocks an hour', '个区块/小时')}` : '—'} />
        <StatCell label={L('Base fee', '基础费用')} value={c.data ? `${c.data.gasGwei.toFixed(4)}` : '—'} sub="gwei" />
        <StatCell label={L('Blocks full, last 100', '最近 100 个区块满载率')} value={c.data ? `${Math.round((c.data.gasUsed.reduce((a, b) => a + b, 0) / Math.max(1, c.data.gasUsed.length)) * 100)}%` : '—'} sub={L('average gas used of the target', '平均 gas 使用占目标比例')} />
      </section>

      <section className="card mt-4 p-4" aria-labelledby="bf-title">
        <h2 id="bf-title" className="card-title">{L('Base fee and gas, last 100 blocks', '最近 100 个区块的基础费用与 gas')}</h2>
        <div className="mt-4 flex h-[140px] items-end gap-[2px]" role="img" aria-label={L('Bar chart of gas used per block', '每个区块 gas 使用柱状图')}>
          {(c.data?.gasUsed ?? Array(100).fill(0)).map((g, i) => (
            <span key={i} className="flex-1 rounded-t-[1px] bg-violet/70" style={{ height: `${Math.max(2, g * 100)}%` }} title={`${Math.round(g * 100)}%`} />
          ))}
        </div>
        <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="mt-3 h-[60px] w-full" aria-hidden>
          {fees.length > 1 && (
            <polyline
              fill="none"
              stroke="#9ea2a9"
              strokeWidth="0.6"
              vectorEffect="non-scaling-stroke"
              points={fees.map((f, i) => `${(i / (fees.length - 1)) * 100},${28 - ((f - fMin) / (fMax - fMin || 1)) * 26}`).join(' ')}
            />
          )}
        </svg>
        <div className="mt-1 flex justify-between text-[10.5px] text-mute">
          <span>
            <span className="mr-1 inline-block h-2 w-2 rounded-[2px] bg-violet/70" />
            {L('gas used', 'gas 使用')} · <span className="mr-1 inline-block h-[2px] w-3 bg-yarn-orange align-middle" />
            {L('base fee', '基础费用')} {fees.length ? `${fMin.toFixed(4)}–${fMax.toFixed(4)} gwei` : ''}
          </span>
          <span>{L('oldest → newest', '最早 → 最新')}</span>
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <section className="card p-4" aria-labelledby="dex-title">
          <h2 id="dex-title" className="card-title">{L('Volume by exchange', '各交易所交易量')}</h2>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full">
            {byDex.map((x, i) => (
              <span key={x.k} style={{ width: `${x.pct}%`, background: BAR[i % BAR.length] }} />
            ))}
          </div>
          <ul className="mt-4 space-y-2 text-[12px]">
            {byDex.map((x, i) => (
              <li key={x.k} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: BAR[i % BAR.length] }} />
                <span className="flex-1 text-cream">{x.k}</span>
                <span className="num text-mute">{x.pct.toFixed(1)}%</span>
                <span className="num w-20 text-right">{fmtUsd(x.v)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 border-t border-line pt-4">
            <div className="label">{L('Stock tokens’ share of volume', '股票代币的交易量占比')}</div>
            <div className="num mt-1 text-[22px]">{d ? `${share.toFixed(1)}%` : '—'}</div>
            <div className="mt-2 flex h-[3px] overflow-hidden rounded-full bg-ink-4">
              <span className="bg-yarn-lime" style={{ width: `${share}%` }} />
            </div>
            <div className="mt-1.5 text-[10.5px] text-mute">
              {fmtUsd(stockVol)} {L('in stock tokens', '股票代币')} · {fmtUsd(coinVol)} {L('in everything else', '其他代币')}
            </div>
          </div>
        </section>
        <section className="card overflow-hidden" aria-labelledby="fee-title">
          <h2 id="fee-title" className="card-title p-4 pb-2">{L('Pools paying the most fees', '支付手续费最多的池子')}</h2>
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-[12px]">
              <thead className="text-[10.5px] text-mute">
                <tr className="border-b border-line">
                  <th className="px-4 py-2 font-medium">{L('Pool', '池子')}</th>
                  <th className="px-4 py-2 font-medium">{L('Exchange', '交易所')}</th>
                  <th className="px-4 py-2 text-right font-medium">{L('Volume', '交易量')}</th>
                  <th className="px-4 py-2 text-right font-medium">{L('Fees to LPs', 'LP 手续费')}</th>
                </tr>
              </thead>
              <tbody>
                {topFees.map((p) => (
                  <tr key={p.address} className="border-b border-line last:border-0">
                    <td className="px-4 py-2.5">
                      <a href={geckoPool(p.address)} target="_blank" rel="noopener noreferrer" className="font-medium text-cream hover:text-violet-soft">
                        {p.name.replace('WETH', 'ETH')}
                      </a>
                    </td>
                    <td className="px-4 py-2.5 text-mute">{p.dexName}</td>
                    <td className="num px-4 py-2.5 text-right">{fmtUsd(p.volume[tf])}</td>
                    <td className="num px-4 py-2.5 text-right text-violet-soft">{fmtUsd(p.fees, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <p className="mt-4 text-[10.5px] text-mute">{L('Fees are volume times the fee tier named in the pool; dynamic-fee pools are left out of the fee count.', '手续费 = 交易量 × 池子标注的费率；动态费率池子不计入手续费统计。')}</p>
    </div>
  )
}
