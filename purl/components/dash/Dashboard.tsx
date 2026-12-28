'use client'
import Link from 'next/link'
import { useState } from 'react'
import { useChain, useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { useWallet } from '@/lib/wallet'
import { usePositions, positionUsd } from '@/lib/positions'
import type { Timeframe } from '@/lib/types'
import { fmtInt, fmtPct, fmtPrice, fmtUsd } from '@/lib/format'
import { PageHead } from '../PageHead'
import { Segmented } from '../Segmented'
import { Treemap } from './Treemap'
import { CoinRows } from './CoinRows'
import { CirclesList } from '../landing/CirclesSection'
import { ConnectButton } from '../ConnectButton'

export function StatCell({ label, value, sub, children }: { label: string; value: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col bg-ink-2 p-4">
      <div className="label">{label}</div>
      <div className="num mt-1.5 truncate text-[18px] text-cream sm:text-[21px]">{value}</div>
      {sub && <div className="mt-1 truncate text-[10.5px] text-mute">{sub}</div>}
      {children}
    </div>
  )
}

export function Dashboard() {
  const { L } = useLang()
  const [tf, setTf] = useState<Timeframe>('24h')
  const [by, setBy] = useState<'volume' | 'liquidity'>('volume')
  const m = useMarket()
  const c = useChain()
  const d = m.data
  const tot = d?.totals[tf]
  const coins = d?.coins ?? []
  const ranked = coins.filter((x) => x.change[tf] != null && !x.isStock && x.volume[tf] > 0)
  const upMost = [...ranked].filter((x) => x.change[tf]! > 0).sort((a, b) => b.change[tf]! - a.change[tf]!).slice(0, 7)
  const downMost = [...ranked].filter((x) => x.change[tf]! < 0).sort((a, b) => a.change[tf]! - b.change[tf]!).slice(0, 7)
  const stocks = coins.filter((x) => x.isStock).sort((a, b) => b.volume[tf] - a.volume[tf]).slice(0, 10)
  const tfLabel = { '1h': L('1 hour', '1 小时'), '6h': L('6 hours', '6 小时'), '24h': L('24 hours', '24 小时') }[tf]
  const ethChg = d?.ethChange[tf]

  return (
    <div className="wrap">
      <PageHead
        title={L('Dashboard', '仪表盘')}
        sub={L('Robinhood Chain right now, and what your wallet has working in it.', 'Robinhood Chain 的实时状况，以及你的钱包在其中的资金运作。')}
        right={<Segmented label={L('Timeframe', '时间范围')} value={tf} onChange={setTf} options={[{ value: '1h', label: '1h' }, { value: '6h', label: '6h' }, { value: '24h', label: '24h' }]} />}
      />

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3 lg:grid-cols-6" aria-label={L('Chain figures', '链上数据')}>
        <StatCell
          label={L('ETH in USDG', 'ETH 价格 (USDG)')}
          value={d ? fmtPrice(d.ethUsd) : '—'}
          sub={ethChg != null ? <span className={ethChg >= 0 ? 'text-violet-soft' : 'text-ember-soft'}>{ethChg >= 0 ? '▲' : '▼'} {fmtPct(Math.abs(ethChg)).replace('+', '')} {L('in', '于')} {tfLabel}</span> : '—'}
        />
        <StatCell label={`${L('Volume', '交易量')}, ${tfLabel}`} value={tot ? fmtUsd(tot.volume) : '—'} sub={tot ? `${fmtInt(tot.swaps)} ${L('swaps', '笔兑换')}` : '—'} />
        <StatCell label={L('Liquidity', '流动性')} value={d ? fmtUsd(d.totals.liquidity) : '—'} sub={d ? `${d.totals.pools} ${L('pools', '个池子')}, ${d.totals.coins} ${L('coins', '个代币')}` : '—'} />
        <StatCell label={`${L('Fees paid', '已付手续费')}, ${tfLabel}`} value={tot ? fmtUsd(tot.fees) : '—'} sub={L('By traders, in listed pools', '由交易者支付，已收录池子')} />
        <StatCell label={`${L('Up or down', '涨或跌')}, ${tfLabel}`} value={tot ? `${tot.up} / ${tot.down}` : '—'}>
          {tot && (
            <div className="mt-3 flex h-[3px] gap-1">
              <span className="rounded-full bg-violet" style={{ flex: tot.up || 0.001 }} />
              <span className="rounded-full bg-ember" style={{ flex: tot.down || 0.001 }} />
            </div>
          )}
        </StatCell>
        <StatCell label={L('Gas used, last 100 blocks', '最近 100 个区块的 gas 使用')} value={c.data ? `${c.data.gasGwei.toFixed(3)}` : '—'} sub={c.data ? 'gwei' : undefined}>
          {c.data && (
            <div className="mt-2 flex h-5 items-end gap-px" aria-hidden>
              {c.data.gasUsed.map((g, i) => (
                <span key={i} className="flex-1 rounded-[1px] bg-violet/70" style={{ height: `${Math.max(6, g * 100)}%`, opacity: 0.35 + g * 0.65 }} />
              ))}
            </div>
          )}
        </StatCell>
      </section>

      <section className="card mt-4 p-4" aria-labelledby="tm-title">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="tm-title" className="card-title">
            {L('Every listed coin', '所有已收录代币')}
          </h2>
          <Segmented size="sm" label={L('Tile size', '方块大小')} value={by} onChange={setBy} options={[{ value: 'volume', label: L('By volume', '按交易量') }, { value: 'liquidity', label: L('By liquidity', '按流动性') }]} />
        </div>
        {d ? <Treemap coins={coins} tf={tf} by={by} /> : <div className="h-[400px] animate-pulse rounded-lg bg-ink-3" />}
        <div className="mt-3 flex flex-wrap items-center gap-3 text-[10.5px] text-mute">
          <span className="num">-12%</span>
          <span className="h-1.5 w-24 rounded-full bg-gradient-to-r from-[#b22c1e] via-[#251719] to-[#8634c4]" />
          <span className="num">+12%</span>
          <span>{L('Tile area follows the square root of volume, so small coins stay visible.', '方块面积按交易量的平方根计算，让小币种也能看见。')}</span>
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="card p-4" aria-labelledby="up-title">
          <h2 id="up-title" className="card-title mb-2">{`${L('Up most', '涨幅最大')}, ${tfLabel}`}</h2>
          {d ? <CoinRows coins={upMost} tf={tf} empty={L('Nothing is up in this window.', '该时间段内没有上涨的代币。')} /> : <Skeleton />}
        </section>
        <section className="card p-4" aria-labelledby="down-title">
          <h2 id="down-title" className="card-title mb-2">{`${L('Down most', '跌幅最大')}, ${tfLabel}`}</h2>
          {d ? <CoinRows coins={downMost} tf={tf} empty={L('Nothing is down in this window.', '该时间段内没有下跌的代币。')} /> : <Skeleton />}
        </section>
        <section className="card p-4" aria-labelledby="st-title">
          <h2 id="st-title" className="card-title mb-2">{L('Robinhood stock tokens', 'Robinhood 股票代币')}</h2>
          {d ? <CoinRows coins={stocks} tf={tf} /> : <Skeleton />}
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <YourLiquidity />
        <section className="card p-4" aria-labelledby="cr-title">
          <div className="flex items-center justify-between">
            <h2 id="cr-title" className="card-title">{L('Circles', '圈子')}</h2>
            <Link href="/stats" className="text-[11.5px] text-violet-soft underline decoration-violet/40 underline-offset-4 hover:text-cream">
              {L('PURL statistics', 'PURL 统计')}
            </Link>
          </div>
          <CirclesList compact />
        </section>
      </div>

      <p className="mt-6 text-[10.5px] text-mute">
        {L(
          `Volume, liquidity and price moves from GeckoTerminal${d ? `, read ${Math.max(0, Math.round((Date.now() - d.updatedAt) / 60000))} min ago` : ''}. ETH, gas and blocks from the chain. Pools with under 10 traders a day and under $50K of liquidity are left out.`,
          `交易量、流动性和价格变动来自 GeckoTerminal${d ? `，${Math.max(0, Math.round((Date.now() - d.updatedAt) / 60000))} 分钟前读取` : ''}。ETH、gas 和区块来自链上。每日交易者少于 10 人且流动性低于 5 万美元的池子不计入。`,
        )}
        {m.isError && <span className="ml-2 text-ember-soft">{L('GeckoTerminal did not answer; retrying.', 'GeckoTerminal 未响应，正在重试。')}</span>}
      </p>
    </div>
  )
}

function Skeleton() {
  return (
    <div className="space-y-3 py-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-8 animate-pulse rounded-md bg-ink-3" />
      ))}
    </div>
  )
}

function YourLiquidity() {
  const { L } = useLang()
  const w = useWallet()
  const m = useMarket()
  const q = usePositions(w.address)
  const list = q.data ?? []
  const totals = list.reduce(
    (s, p) => {
      const u = positionUsd(p, m.data)
      return { value: s.value + u.value, fees: s.fees + u.fees, live: s.live + (p.liquidity > 0n ? 1 : 0), inRange: s.inRange + (p.inRange && p.liquidity > 0n ? 1 : 0) }
    },
    { value: 0, fees: 0, live: 0, inRange: 0 },
  )
  return (
    <section className="card p-4" aria-labelledby="yl-title">
      <h2 id="yl-title" className="card-title">{L('Your liquidity', '你的流动性')}</h2>
      {!w.address ? (
        <div className="mt-4 flex flex-col items-center rounded-xl border border-dashed border-white/[0.12] px-6 py-10 text-center">
          <h3 className="text-[16px] font-medium tracking-[-0.02em]">{L('Connect to see your side', '连接以查看你的部分')}</h3>
          <p className="mt-2 max-w-[360px] text-[12px] leading-relaxed text-mute">
            {L('Value, uncollected fees and where your money sits, read from your position NFTs.', '价值、未领取的手续费以及你的资金所在位置，均读取自你的仓位 NFT。')}
          </p>
          <ConnectButton className="mt-5" />
        </div>
      ) : q.isLoading ? (
        <div className="mt-4 h-40 animate-pulse rounded-xl bg-ink-3" />
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line">
          {[
            [L('Value now', '当前价值'), fmtUsd(totals.value)],
            [L('Uncollected fees', '未领取手续费'), fmtUsd(totals.fees, 2)],
            [L('Positions with liquidity', '有流动性的仓位'), `${totals.live}`],
            [L('In range now', '当前在区间内'), `${totals.inRange} / ${totals.live}`],
          ].map(([k, v]) => (
            <div key={k} className="bg-ink-2 p-4">
              <div className="label">{k}</div>
              <div className="num mt-1 text-[19px]">{v}</div>
            </div>
          ))}
          <div className="col-span-2 flex items-center justify-between bg-ink-2 p-3">
            <span className="text-[11.5px] text-mute">{list.length ? L(`${list.length} position NFTs in this wallet`, `此钱包共有 ${list.length} 个仓位 NFT`) : L('No Uniswap v3 positions yet.', '还没有 Uniswap v3 仓位。')}</span>
            <Link href={list.length ? '/positions' : '/terminal'} className="btn-ghost">
              {list.length ? L('Open positions', '打开仓位') : L('Build a weave', '开始编织')}
            </Link>
          </div>
        </div>
      )}
    </section>
  )
}
