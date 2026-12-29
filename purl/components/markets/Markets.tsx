'use client'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import type { Coin, PoolRow, Timeframe } from '@/lib/types'
import { fmtInt, fmtPct, fmtPrice, fmtUsd } from '@/lib/format'
import { explorerToken, geckoPool } from '@/lib/chain'
import { PageHead } from '../PageHead'
import { Segmented } from '../Segmented'
import { TokenIcon } from '../TokenIcon'

type SortKey = 'volume' | 'liquidity' | 'change' | 'price' | 'swaps'

export function Markets() {
  const { L } = useLang()
  const params = useSearchParams()
  const router = useRouter()
  const m = useMarket()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [kind, setKind] = useState<'all' | 'stocks' | 'cn' | 'coins'>((params.get('kind') as any) || 'all')
  useEffect(() => {
    const k = params.get('kind')
    setKind(k === 'stocks' || k === 'cn' || k === 'coins' ? k : 'all')
    const qq = params.get('q')
    if (qq != null) setQ(qq)
  }, [params])
  const [tf, setTf] = useState<Timeframe>('24h')
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'volume', dir: -1 })
  const [open, setOpen] = useState<string | null>(null)

  useEffect(() => {
    const u = new URLSearchParams()
    if (q) u.set('q', q)
    if (kind !== 'all') u.set('kind', kind)
    router.replace(`/markets${u.size ? `?${u}` : ''}`, { scroll: false })
  }, [q, kind, router])

  const pools = useMemo(() => new Map((m.data?.pools ?? []).map((p) => [p.address, p])), [m.data])
  const rows = useMemo(() => {
    let list = m.data?.coins ?? []
    // Stock views list only what can really be bought here: a Uniswap v3, Uniswap v4 or Aerodrome pool with liquidity.
    if (kind === 'stocks') list = list.filter((c) => c.isStock && c.region !== 'cn' && c.buyable)
    if (kind === 'cn') list = list.filter((c) => c.isStock && c.region === 'cn' && c.buyable)
    if (kind === 'coins') list = list.filter((c) => !c.isStock)
    const s = q.trim().toLowerCase()
    if (s) list = list.filter((c) => c.symbol.toLowerCase().includes(s) || c.name.toLowerCase().includes(s) || c.id === s)
    const val = (c: Coin) => (sort.k === 'volume' ? c.volume[tf] : sort.k === 'liquidity' ? c.liquidityUsd : sort.k === 'change' ? c.change[tf] ?? -1e9 : sort.k === 'swaps' ? c.swaps[tf] : c.priceUsd)
    return [...list].sort((a, b) => (val(a) - val(b)) * sort.dir)
  }, [m.data, q, kind, sort, tf])

  useEffect(() => {
    if (rows.length === 1) setOpen(rows[0].id)
  }, [rows])

  const th = (k: SortKey, label: string, cls = '') => (
    <th scope="col" className={`px-3 py-3 font-medium ${cls}`} aria-sort={sort.k === k ? (sort.dir < 0 ? 'descending' : 'ascending') : 'none'}>
      <button onClick={() => setSort((s) => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : -1 }))} className={`inline-flex items-center gap-1 hover:text-cream ${sort.k === k ? 'text-cream' : ''}`}>
        {label}
        <span className="text-[9px]">{sort.k === k ? (sort.dir < 0 ? '▼' : '▲') : ''}</span>
      </button>
    </th>
  )

  return (
    <div className="wrap">
      <PageHead
        title={kind === 'stocks' ? L('US stocks', '美股') : kind === 'cn' ? L('Chinese stocks', '中概股') : L('Markets', '市场')}
        sub={
          kind === 'stocks'
            ? L('US stock tokens on Robinhood Chain that you can buy right here, through Uniswap v3, Uniswap v4 or Aerodrome pools with real liquidity.', 'Robinhood Chain 上可在此直接买入的美股代币，经由有真实流动性的 Uniswap v3、Uniswap v4 或 Aerodrome 池子。')
            : kind === 'cn'
              ? L('US-listed Chinese companies tokenized by Robinhood that you can buy right here, through Uniswap v3, Uniswap v4 or Aerodrome pools with real liquidity.', 'Robinhood 代币化、可在此直接买入的中概股，经由有真实流动性的 Uniswap v3、Uniswap v4 或 Aerodrome 池子。')
              : L('Every coin with a live pool on Robinhood Chain, grouped from the pools that trade it.', 'Robinhood Chain 上所有拥有活跃池子的代币，按交易它们的池子汇总。')
        }
        right={<Segmented label={L('Timeframe', '时间范围')} value={tf} onChange={setTf} options={[{ value: '1h', label: '1h' }, { value: '6h', label: '6h' }, { value: '24h', label: '24h' }]} />}
      />
      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-3 sm:flex-row sm:items-center sm:justify-between">
          <Segmented
            size="sm"
            label={L('Kind', '类别')}
            value={kind}
            onChange={setKind}
            options={[
              { value: 'all', label: L('All', '全部') },
              { value: 'stocks', label: L('US stocks', '美股') },
              { value: 'cn', label: L('Chinese stocks', '中概股') },
              { value: 'coins', label: L('Coins', '加密代币') },
            ]}
          />
          <label className="relative block sm:w-72">
            <span className="sr-only">{L('Search coins', '搜索代币')}</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L('Search by name, ticker or address', '按名称、代码或地址搜索')} className="input pl-9" />
            <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-dim" width="14" height="14" viewBox="0 0 14 14" aria-hidden>
              <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <path d="M9.5 9.5L13 13" stroke="currentColor" strokeWidth="1.4" />
            </svg>
          </label>
        </div>
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-left sm:min-w-[760px] text-[12.5px]">
            <thead className="text-[10.5px] text-mute">
              <tr className="border-b border-line">
                <th scope="col" className="px-3 py-3 font-medium">
                  {L('Coin', '代币')}
                </th>
                {th('price', L('Price', '价格'), 'text-right')}
                {th('change', L('Change', '涨跌'), 'text-right')}
                {th('volume', L('Volume', '交易量'), 'text-right hidden sm:table-cell')}
                {th('swaps', L('Swaps', '兑换'), 'text-right hidden md:table-cell')}
                {th('liquidity', L('Liquidity', '流动性'), 'text-right hidden sm:table-cell')}
                <th scope="col" className="hidden px-3 py-3 text-right font-medium md:table-cell">
                  {L('Pools', '池子')}
                </th>
              </tr>
            </thead>
            <tbody>
              {!m.data &&
                Array.from({ length: 10 }).map((_, i) => (
                  <tr key={i} className="border-b border-line">
                    <td colSpan={7} className="px-3 py-3">
                      <div className="h-6 animate-pulse rounded bg-ink-3" />
                    </td>
                  </tr>
                ))}
              {rows.map((c) => {
                const chg = c.change[tf]
                const isOpen = open === c.id
                return (
                  <Fragment key={c.id}>
                    <tr className={`cursor-pointer border-b border-line transition-colors hover:bg-white/[0.02] ${isOpen ? 'bg-white/[0.025]' : ''}`} onClick={() => router.push(`/coin/${c.id}`)}>
                      <td className="px-3 py-2.5">
                        <Link href={`/coin/${c.id}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-2.5 text-left">
                          <TokenIcon src={c.image} symbol={c.symbol} size={26} />
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5 font-semibold text-cream">
                              {c.symbol}
                              {c.isStock && <span className="rounded bg-yarn-lime/15 px-1 py-px text-[9px] font-medium text-yarn-lime">{L('STOCK', '股票')}</span>}
                            </span>
                            <span className="block max-w-[92px] truncate text-[11px] text-mute sm:max-w-[230px]">{c.name}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="num px-3 text-right">${fmtPrice(c.priceUsd)}</td>
                      <td className={`num px-3 text-right ${chg == null ? 'text-dim' : chg >= 0 ? 'text-[#4ade80]' : 'text-ember-soft'}`}>{fmtPct(chg)}</td>
                      <td className="num hidden px-3 text-right sm:table-cell">{fmtUsd(c.volume[tf])}</td>
                      <td className="num hidden px-3 text-right text-mute md:table-cell">{fmtInt(c.swaps[tf])}</td>
                      <td className="num hidden px-3 text-right sm:table-cell">{fmtUsd(c.liquidityUsd)}</td>
                      <td className="num hidden px-3 text-right text-mute md:table-cell">{c.pools.length}</td>
                    </tr>
                    {isOpen && (
                      <tr className="border-b border-line bg-ink/60">
                        <td colSpan={7} className="px-3 py-3">
                          <PoolList coin={c} pools={c.pools.map((a) => pools.get(a)).filter(Boolean) as PoolRow[]} tf={tf} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
              {m.data && !rows.length && (
                <tr>
                  <td colSpan={7} className="px-3 py-12 text-center text-mute">
                    {L('No coin matches that search.', '没有匹配的代币。')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-4 text-[10.5px] text-mute">
        {L(
          'Prices and changes come from each coin’s deepest pool on GeckoTerminal. Volume and liquidity add up every listed pool that trades the coin.',
          '价格和涨跌来自 GeckoTerminal 上每个代币流动性最深的池子。交易量和流动性为所有交易该代币的已收录池子之和。',
        )}
      </p>
    </div>
  )
}

function PoolList({ coin, pools, tf }: { coin: Coin; pools: PoolRow[]; tf: Timeframe }) {
  const { L } = useLang()
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-mute">
        {coin.id !== 'eth' && (
          <a href={explorerToken(coin.id)} target="_blank" rel="noopener noreferrer" className="chip font-mono">
            {coin.id.slice(0, 10)}…{coin.id.slice(-6)} ↗
          </a>
        )}
      </div>
      <div className="grid gap-1.5">
        {pools.map((p) => (
          <div key={p.address} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-line bg-ink-2 px-3 py-2 text-[11.5px]">
            <span className="min-w-[150px] font-medium text-cream">{p.name}</span>
            <span className="text-mute">{p.dexName}</span>
            <span className="num text-mute">
              {L('vol', '量')} {fmtUsd(p.volume[tf])}
            </span>
            <span className="num text-mute">
              {L('liq', '流动性')} {fmtUsd(p.liquidityUsd)}
            </span>
            <span className="ml-auto flex gap-1.5">
              {p.isUniV3 && (
                <>
                  <Link href={`/map?pool=${p.address}`} className="chip">
                    {L('Depth', '深度')}
                  </Link>
                  <Link href={`/terminal?pool=${p.address}`} className="chip border-violet/40 text-violet-soft">
                    {L('Weave', '编织')}
                  </Link>
                </>
              )}
              <a href={geckoPool(p.address)} target="_blank" rel="noopener noreferrer" className="chip">
                {L('Chart', '图表')} ↗
              </a>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
