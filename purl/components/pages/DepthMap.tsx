'use client'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import { isAddress } from 'viem'
import { ETH_USDG_POOL, geckoPool, sameAddr } from '@/lib/chain'
import { useDepth, useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { fmtAmount, fmtInt, fmtPrice, fmtUsd } from '@/lib/format'
import { PageHead } from '../PageHead'
import { Segmented } from '../Segmented'
import { DepthGrid } from '../DepthGrid'

export function DepthMap() {
  const { L } = useLang()
  const params = useSearchParams()
  const router = useRouter()
  const m = useMarket()
  const qp = params.get('pool')
  const pool = qp && isAddress(qp) ? qp : ETH_USDG_POOL
  const [range, setRange] = useState(Number(params.get('range')) === 2 ? 2 : Number(params.get('range')) === 20 ? 20 : 6)
  const q = useDepth(range, 60, sameAddr(pool, ETH_USDG_POOL) ? undefined : pool)
  const d = q.data
  const uni = useMemo(() => (m.data?.pools ?? []).filter((p) => p.isUniV3).slice(0, 40), [m.data])
  const sym = (s?: string) => (s === 'WETH' ? 'ETH' : s ?? '')
  const biggest = d ? [...d.buckets].sort((a, b) => b.usd - a.usd).slice(0, 5) : []

  return (
    <div className="wrap">
      <PageHead
        title={L('Depth map', '深度图')}
        sub={L('Where the money rests in a pool, slice by slice of price. Read from the pool’s own ticks every minute.', '池子中的资金按价格逐段分布在哪里。每分钟从池子本身的 tick 读取。')}
        right={<Segmented label={L('Range', '范围')} value={range} onChange={setRange} options={[{ value: 2, label: '±2%' }, { value: 6, label: '±6%' }, { value: 20, label: '±20%' }]} />}
      />
      <div className="card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-[12px] text-mute">
            {L('Pool', '池子')}
            <select value={pool} onChange={(e) => router.replace(`/map?pool=${e.target.value}&range=${range}`, { scroll: false })} className="input w-auto py-1.5 text-[12px]">
              {!uni.some((u) => sameAddr(u.address, pool)) && <option value={pool}>{d ? `${sym(d.token0.symbol)} / ${sym(d.token1.symbol)}` : pool.slice(0, 10)}</option>}
              {uni.map((u) => (
                <option key={u.address} value={u.address}>
                  {u.name.replace('WETH', 'ETH')}
                </option>
              ))}
            </select>
          </label>
          {d && (
            <div className="flex flex-wrap gap-2">
              <Link href={`/terminal?pool=${pool}&range=${range}`} className="btn-primary">
                {L('Weave in this pool', '在此池子编织')}
              </Link>
              <a href={geckoPool(pool)} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                GeckoTerminal ↗
              </a>
            </div>
          )}
        </div>
        <DepthGrid depth={d} height={420} />
        {q.isError && <p className="mt-3 text-[12px] text-ember-soft">{L('This pool could not be read. Only Uniswap v3 pools from the chain’s factory are supported.', '无法读取该池子。仅支持链上工厂合约的 Uniswap v3 池子。')}</p>}
        <div className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-4">
          {[
            [`${sym(d?.token1.symbol)} ${L('waiting below', '在下方等待')}`, d ? fmtUsd(d.belowUsd) : '—'],
            [`${sym(d?.token0.symbol)} ${L('in', '以')} ${sym(d?.token1.symbol)}`, d ? fmtPrice(d.price) : '—'],
            [`${sym(d?.token0.symbol)} ${L('for sale above', '在上方待售')}`, d ? fmtUsd(d.aboveUsd) : '—'],
            [L('Read at block', '读取区块'), d ? fmtInt(d.block) : '—'],
          ].map(([k, v]) => (
            <div key={k}>
              <div className="label">{k}</div>
              <div className="num mt-1 text-[17px]">{v}</div>
            </div>
          ))}
        </div>
      </div>
      {d && (
        <section className="card mt-4 p-4" aria-labelledby="deep-title">
          <h2 id="deep-title" className="card-title mb-3">
            {L('Deepest slices', '最深的价格段')}
          </h2>
          <ul className="divide-y divide-line text-[12px]">
            {biggest.map((b, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="num">
                  {fmtPrice(b.lo)} – {fmtPrice(b.hi)}
                </span>
                <span className="num text-mute">
                  {b.amount0 > 0 && `${fmtAmount(b.amount0)} ${sym(d.token0.symbol)} `}
                  {b.amount1 > 0 && `${fmtAmount(b.amount1)} ${sym(d.token1.symbol)}`}
                </span>
                <span className="num text-cream">{fmtUsd(b.usd)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
