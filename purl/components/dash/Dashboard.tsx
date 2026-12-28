'use client'
import Link from 'next/link'
import { useState } from 'react'
import { useChain, useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { useWallet } from '@/lib/wallet'
import { usePositions, positionUsd } from '@/lib/positions'
import type { Timeframe } from '@/lib/types'
import { fmtInt, fmtPct, fmtPrice, fmtUsd } from '@/lib/format'
import { TokenIcon } from '../TokenIcon'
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
      <h1 className="sr-only">{L('Dashboard', '仪表盘')}</h1>
      <section className="card relative overflow-hidden" aria-label={L('Overview', '概览')}>
        <div className="pointer-events-none absolute -right-20 -top-24 h-[360px] w-[620px] rotate-[-18deg] rounded-full bg-[radial-gradient(closest-side,rgba(74,222,128,0.09),transparent)] blur-2xl" aria-hidden />
        <div className="grid lg:grid-cols-[1fr_300px]">
          <div className="relative p-6 sm:p-8">
            <h2 className="max-w-[560px] text-[30px] font-semibold leading-[1.08] tracking-[-0.035em] sm:text-[36px]">
              {L('Knit liquidity,', '编织流动性，')}
              <br />
              {L('settled on Robinhood Chain.', '在 Robinhood Chain 上结算。')}
            </h2>
            <p className="mt-4 max-w-[470px] text-[13px] leading-[1.7] text-mute">
              {L(
                'One deposit spread across many Uniswap v3 price steps, signed once. Weave stock tokens like NVIDIA and Tesla or coins like ETH, collect the fees your steps earn, and watch it all fill live from the chain.',
                '一笔存款分布到多个 Uniswap v3 价格档位，只需签名一次。编织 NVIDIA、Tesla 等股票代币或 ETH 等加密代币，领取各档位赚取的手续费，并从链上实时查看成交。',
              )}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href="/markets" className="rounded-lg bg-cream px-4 py-2.5 text-[12.5px] font-semibold text-ink transition-opacity hover:opacity-90">
                {L('Browse markets', '浏览市场')}
              </Link>
              <Link href="/terminal" className="rounded-lg border border-line bg-white/[0.03] px-4 py-2.5 text-[12.5px] font-semibold text-cream transition-colors hover:bg-white/[0.07]">
                {L('Open the terminal', '打开终端')}
              </Link>
              <Link href="/docs" className="rounded-lg border border-line bg-white/[0.03] px-4 py-2.5 text-[12.5px] font-semibold text-cream transition-colors hover:bg-white/[0.07]">
                {L('Read technical docs', '阅读技术文档')}
              </Link>
            </div>
          </div>
          <dl className="relative grid grid-cols-2 gap-x-6 border-t border-line px-6 py-4 lg:flex lg:flex-col lg:justify-center lg:border-l lg:border-t-0">
            {[
              [L('Total liquidity', '总流动性'), d ? fmtUsd(d.totals.liquidity) : '—'],
              [L('Volume, 24 hours', '24 小时交易量'), d ? fmtUsd(d.totals['24h'].volume) : '—'],
              [L('Fees paid, 24 hours', '24 小时手续费'), d ? fmtUsd(d.totals['24h'].fees) : '—'],
              [L('Pools listed', '已收录池子'), d ? `${d.totals.pools}` : '—'],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0 border-b border-line py-3.5 max-lg:[&:nth-last-child(-n+2)]:border-0 lg:last:border-0">
                <dt className="text-[10px] font-medium uppercase tracking-[0.1em] text-cream/70">{k}</dt>
                <dd className="mt-1.5 truncate text-[19px] font-semibold tracking-[-0.02em] sm:text-[22px]">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="grid grid-cols-2 border-t border-line bg-ink/60 lg:grid-cols-4">
          {[
            [L('ETH in USDG', 'ETH 价格 (USDG)'), d ? fmtPrice(d.ethUsd) : '—', d?.ethChange['24h'] != null ? fmtPct(d.ethChange['24h']) : ''],
            [L('Robinhood Chain block height', 'Robinhood Chain 区块高度'), c.data ? fmtInt(c.data.block) : '—', ''],
            [L('Base fee', '基础费用'), c.data ? `${c.data.gasGwei.toFixed(4)} gwei` : '—', ''],
            [L('Coins up / down, 24h', '24 小时涨 / 跌'), d ? `${d.totals['24h'].up} / ${d.totals['24h'].down}` : '—', ''],
          ].map(([k, v, x], i) => (
            <div key={k} className={`min-w-0 px-5 py-4 ${i % 2 ? '' : 'border-r'} border-line lg:border-r lg:last:border-r-0`}>
              <div className="truncate text-[10px] font-medium uppercase tracking-[0.1em] text-cream/70">{k}</div>
              <div className={`num mt-2 truncate text-[13.5px] font-bold ${i === 0 ? 'text-[#f2c66d]' : ''}`}>
                {v} {x && <span className={`ml-1 text-[11px] ${x.startsWith('-') ? 'text-ember-soft' : 'text-cream/70'}`}>{x}</span>}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_380px]">
        <MarketPerformance />
        <div className="flex flex-col gap-4">
          <section className="card" aria-labelledby="stk-title">
            <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
              <h2 id="stk-title" className="text-[12px] font-bold uppercase tracking-[0.04em]">{L('On-chain US stocks', '链上美股')}</h2>
              <Link href="/markets?kind=stocks" className="text-[11.5px] text-mute hover:text-cream">
                {L('View all', '查看全部')}
              </Link>
            </div>
            <div className="px-4 pb-2">{d ? <CoinRows coins={stocks.slice(0, 5)} tf="24h" /> : <Skeleton />}</div>
          </section>
          <RuntimeSnapshot />
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-[18px] font-semibold tracking-[-0.02em]">{L('Every listed coin', '所有已收录代币')}</h2>
        <Segmented label={L('Timeframe', '时间范围')} value={tf} onChange={setTf} options={[{ value: '1h', label: '1h' }, { value: '6h', label: '6h' }, { value: '24h', label: '24h' }]} />
      </div>

      <section className="card mt-3 p-4" aria-labelledby="tm-title">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 id="tm-title" className="card-title">
            {L('Coin map', '代币地图')}
          </h3>
          <Segmented size="sm" label={L('Tile size', '方块大小')} value={by} onChange={setBy} options={[{ value: 'volume', label: L('By volume', '按交易量') }, { value: 'liquidity', label: L('By liquidity', '按流动性') }]} />
        </div>
        {d ? <Treemap coins={coins} tf={tf} by={by} /> : <div className="h-[400px] animate-pulse rounded-lg bg-ink-3" />}
        <div className="mt-3 flex flex-wrap items-center gap-3 text-[10.5px] text-mute">
          <span className="num">-12%</span>
          <span className="h-1.5 w-24 rounded-full bg-gradient-to-r from-[#7f1d1d] via-[#1b1b1d] to-[#15803d]" />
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

function MarketPerformance() {
  const { L } = useLang()
  const m = useMarket()
  const rows = (m.data?.coins ?? []).slice().sort((a, b) => b.volume['24h'] - a.volume['24h']).slice(0, 9)
  return (
    <section className="card overflow-hidden" aria-labelledby="mp-title">
      <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
        <h2 id="mp-title" className="text-[12px] font-bold uppercase tracking-[0.04em]">{L('Market performance', '市场表现')}</h2>
        <span className="font-mono text-[10.5px] text-dim">{m.data ? L(`${m.data.totals.coins} listed`, `已收录 ${m.data.totals.coins} 个`) : ''}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-left">
          <thead>
            <tr className="border-b border-line text-[10px] font-medium uppercase tracking-[0.1em] text-dim">
              <th className="px-4 py-3 font-normal">{L('Coin', '代币')}</th>
              <th className="px-4 py-3 text-right font-normal">{L('Current price', '当前价格')}</th>
              <th className="px-4 py-3 text-right font-normal">{L('24h change', '24 小时涨跌')}</th>
              <th className="px-4 py-3 text-right font-normal">{L('Liquidity', '流动性')}</th>
              <th className="px-4 py-3 text-right font-normal">{L('Volume', '交易量')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const ch = c.change['24h']
              return (
                <tr key={c.id} className="border-b border-line last:border-0 hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <Link href={`/markets?q=${encodeURIComponent(c.symbol)}`} className="flex items-center gap-3">
                      <TokenIcon src={c.image} symbol={c.symbol} size={28} />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold">{c.symbol}</span>
                        <span className="block max-w-[200px] truncate text-[11px] text-mute">{c.name}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="num px-4 py-3 text-right text-[13px] font-semibold">${fmtPrice(c.priceUsd)}</td>
                  <td className={`num px-4 py-3 text-right text-[13px] font-semibold ${ch == null ? 'text-dim' : ch < 0 ? 'text-ember-soft' : 'text-[#4ade80]'}`}>{fmtPct(ch)}</td>
                  <td className="num px-4 py-3 text-right text-[13px] font-bold text-[#f2c66d]">{fmtUsd(c.liquidityUsd)}</td>
                  <td className="num px-4 py-3 text-right text-[13px] text-cream/80">{fmtUsd(c.volume['24h'])}</td>
                </tr>
              )
            })}
            {!rows.length && (
              <tr>
                <td colSpan={5} className="p-4">
                  <Skeleton />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function RuntimeSnapshot() {
  const { L } = useLang()
  const m = useMarket()
  const c = useChain()
  const d = m.data
  const ch = (d?.coins ?? []).map((x) => x.change['24h']).filter((x): x is number => x != null)
  const avg = ch.length ? ch.reduce((a, b) => a + b, 0) / ch.length : null
  const top = d?.coins.slice().sort((a, b) => b.volume['24h'] - a.volume['24h'])[0]
  const stockVol = (d?.coins ?? []).filter((x) => x.isStock).reduce((a, x) => a + x.volume['24h'], 0)
  const share = d && d.totals['24h'].volume ? (stockVol / d.totals['24h'].volume) * 100 : null
  const rows: [string, string][] = [
    [L('24h average change', '24 小时平均涨跌'), avg != null ? fmtPct(avg) : '—'],
    [L('Top-volume coin', '交易量最高'), top?.symbol ?? '—'],
    [L('Stock tokens’ share of volume', '股票代币交易量占比'), share != null ? `${share.toFixed(1)}%` : '—'],
    [L('Swaps, 24 hours', '24 小时兑换笔数'), d ? fmtInt(d.totals['24h'].swaps) : '—'],
    [L('Block time, last 1,000', '最近 1000 个区块出块时间'), c.data?.blockTime ? `${c.data.blockTime.toFixed(3)}s` : '—'],
    [L('Transactions in latest block', '最新区块交易数'), c.data?.txCount != null ? `${c.data.txCount}` : '—'],
  ]
  return (
    <section className="card" aria-labelledby="rs-title">
      <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
        <h2 id="rs-title" className="text-[12px] font-bold uppercase tracking-[0.04em]">{L('Chain runtime snapshot', '链上运行快照')}</h2>
        <span className="font-mono text-[10.5px] text-dim">{L('On-chain realtime', '链上实时')}</span>
      </div>
      <dl className="px-4">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-0">
            <dt className="text-[12.5px] text-mute">{k}</dt>
            <dd className="num text-[12.5px] font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
