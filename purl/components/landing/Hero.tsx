'use client'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { useChain, useDepth, useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { fmtInt, fmtPrice, fmtUsd } from '@/lib/format'
import { HeroBeams } from '../HeroBeams'
import { ContractBox } from '../ContractBox'

export function Hero() {
  const { L, lang } = useLang()
  const depth = useDepth(6, 56)
  const chain = useChain()
  const market = useMarket()
  const [hover, setHover] = useState<number | null>(null)
  const [auto, setAuto] = useState(0)
  const d = depth.data
  const onHover = useCallback((i: number | null) => setHover(i), [])

  // walk through the beams with the biggest slices when nobody is pointing at one
  useEffect(() => {
    if (!d || hover != null) return
    const order = d.buckets.map((b, i) => [b.usd, i] as const).sort((a, b) => b[0] - a[0]).slice(0, 10).map((x) => x[1])
    let k = 0
    setAuto(order[0])
    const id = setInterval(() => setAuto(order[(k = (k + 1) % order.length)]), 2600)
    return () => clearInterval(id)
  }, [d, hover])
  const active = hover ?? auto
  const b = d?.buckets[active]

  return (
    <section className="relative isolate overflow-hidden" aria-labelledby="hero-title">
      <div className="relative flex min-h-[max(600px,min(calc(100svh-120px),820px))] w-full flex-col">
        <HeroBeams depth={d} active={active} onHover={onHover} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-ink" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[70%] bg-gradient-to-b from-ink/70 via-ink/30 to-transparent sm:hidden" />
        <div className="wrap-narrow pointer-events-none relative flex flex-1 flex-col justify-start pb-10 pt-16 sm:pt-20">
          <h1
            id="hero-title"
            className={`animate-rise font-medium text-cream ${lang === 'zh' ? 'text-[60px] leading-[1.05] tracking-[-0.04em] sm:text-[96px]' : 'text-[64px] leading-[0.9] tracking-tightest sm:text-[118px]'}`}
            style={{ textShadow: '0 4px 60px rgba(14,9,10,.6)' }}
          >
            {lang === 'zh' ? (
              <>
                把流动性
                <br />
                织进价格。
              </>
            ) : (
              <>
                Knit liquidity
                <br />
                into price.
              </>
            )}
          </h1>
          <p className="mt-7 max-w-[380px] animate-rise text-[14px] leading-[1.5] text-cream/90 [animation-delay:120ms] sm:text-[15px]">
            {L(
              'Spread one deposit across many Uniswap v3 price steps on Robinhood Chain, then watch every stitch fill as price moves through it.',
              '在 Robinhood Chain 上，把一笔存款分布到多个 Uniswap v3 价格档位，价格穿过时，每一针都会被成交。',
            )}
          </p>
          <div className="pointer-events-auto mt-6 flex animate-rise flex-wrap gap-2.5 [animation-delay:200ms]">
            <Link href="/terminal" className="btn-primary">
              {L('Open the terminal', '打开终端')}
            </Link>
            <Link href="/dashboard" className="btn-ghost">
              {L('See the dashboard', '查看仪表盘')}
            </Link>
          </div>
          <div className="pointer-events-auto mt-4 animate-rise [animation-delay:260ms]">
            <ContractBox />
          </div>
          <div
            className="pointer-events-auto mt-5 w-full max-w-[300px] animate-rise rounded-xl border border-white/[0.12] bg-ink-2/55 p-3 backdrop-blur-md [animation-delay:320ms] sm:mt-6"
            aria-live="polite"
          >
            <div className="text-[11px] font-semibold text-cream">{L('ETH / USDG, live from the pool', 'ETH / USDG，实时读取自池子')}</div>
            <div className="num mt-1 text-[11.5px] text-cream/90">
              {b ? (
                <>
                  {fmtPrice(b.lo)} {L('to', '至')} {fmtPrice(b.hi)} {L('holds', '存有')} <span className="text-cream">{fmtUsd(b.usd)}</span>
                </>
              ) : depth.isError ? (
                L('The pool did not answer. Retrying…', '池子暂未响应，正在重试…')
              ) : (
                L('Reading the pool…', '正在读取池子…')
              )}
            </div>
            <div className="mt-1 text-[10.5px] leading-snug text-mute">
              {L('Each beam is a slice of price. Longer means more resting there.', '每一道光束代表一段价格区间，越长表示停留的资金越多。')}
            </div>
          </div>
        </div>
      </div>

      <div className="wrap-narrow relative -mt-4 grid grid-cols-2 gap-y-5 pb-6 sm:grid-cols-4">
        {[
          { k: L('Block', '区块'), v: chain.data ? fmtInt(chain.data.block) : '—' },
          { k: L('ETH in USDG', 'ETH 价格 (USDG)'), v: d ? fmtPrice(d.price) : market.data ? fmtPrice(market.data.ethUsd) : '—' },
          { k: L('Liquidity in listed pools', '已收录池子的流动性'), v: market.data ? fmtUsd(market.data.totals.liquidity) : '—' },
          { k: L('Pools listed', '已收录池子'), v: market.data ? fmtInt(market.data.totals.pools) : '—' },
        ].map((s, i) => (
          <div key={i} className={i === 3 ? 'sm:text-right' : i === 2 ? 'sm:pl-[18%]' : i === 1 ? 'sm:pl-[22%]' : ''}>
            <div className="text-[10.5px] text-mute">{s.k}</div>
            <div className="num mt-1 text-[15px] text-cream">{s.v}</div>
          </div>
        ))}
      </div>
    </section>
  )
}
