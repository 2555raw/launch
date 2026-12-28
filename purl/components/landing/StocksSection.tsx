'use client'
import Link from 'next/link'
import { useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { fmtPct, fmtPrice, fmtUsd } from '@/lib/format'
import { poolLabel, stockMarkets } from '@/lib/stocks'
import { CHAIN_ID } from '@/lib/chain'
import { TokenIcon } from '../TokenIcon'
import { Sparkline } from '../Sparkline'
import { Reveal } from '../Reveal'
import { AddNetwork } from '../AddNetwork'

export function StocksSection() {
  const { L } = useLang()
  const m = useMarket()
  const all = stockMarkets(m.data)
  const woven = all.filter((s) => s.uni).slice(0, 8)
  const stockVol = all.reduce((a, s) => a + s.coin.volume['24h'], 0)

  return (
    <section className="relative pt-24 sm:pt-28" aria-labelledby="stocks-title">
      <div className="wrap-narrow">
        <Reveal className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="rounded-full border border-yarn-lime/40 bg-yarn-lime/10 px-2 py-0.5 font-mono text-[10px] text-yarn-lime">{L('Stock tokens', '股票代币')}</span>
            <h2 id="stocks-title" className="mt-4 text-[34px] font-medium leading-[1.02] tracking-[-0.045em] sm:text-[40px]">
              {L('Weave the stocks of Robinhood Chain', '编织 Robinhood Chain 上的股票')}
            </h2>
            <p className="mt-4 max-w-[480px] text-[13px] leading-[1.6] text-cream/80">
              {L(
                'NVIDIA, Apple, Tesla, Meta and more trade on Robinhood Chain as tokens. Where one has a Uniswap v3 pool, you can spread a deposit across its price and sell into strength or buy into dips, all in one signature.',
                'NVIDIA、Apple、Tesla、Meta 等以代币形式在 Robinhood Chain 上交易。只要某只股票有 Uniswap v3 池子，你就可以把一笔存款分布在它的价格上，上涨时卖出、下跌时买入，只需一次签名。',
              )}
            </p>
          </div>
          <div className="flex shrink-0 gap-6 font-mono text-[12px]">
            <div>
              <div className="label">{L('Stock tokens listed', '已收录股票代币')}</div>
              <div className="num mt-1 text-[20px] text-cream">{m.data ? all.length : '—'}</div>
            </div>
            <div>
              <div className="label">{L('Traded, 24h', '24 小时成交')}</div>
              <div className="num mt-1 text-[20px] text-cream">{m.data ? fmtUsd(stockVol) : '—'}</div>
            </div>
          </div>
        </Reveal>

        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(woven.length ? woven : Array.from({ length: 8 }, () => null)).map((s, i) => (
            <Reveal key={s?.coin.id ?? i} delay={i * 40} className="min-w-0">
              {s ? (
                <Link href={`/terminal?pool=${s.uni!.address}`} className="card group flex h-full flex-col gap-3 p-4 transition-colors hover:border-violet/50">
                  <div className="flex items-center gap-2.5">
                    <TokenIcon src={s.coin.image} symbol={s.coin.symbol} size={30} />
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-medium text-cream">{s.coin.symbol}</div>
                      <div className="truncate text-[11px] text-mute">{s.coin.name}</div>
                    </div>
                    <Sparkline points={s.coin.spark} up={(s.coin.change['24h'] ?? 0) >= 0} className="ml-auto" />
                  </div>
                  <div className="flex items-baseline justify-between font-mono">
                    <span className="num text-[17px] text-cream">${fmtPrice(s.coin.priceUsd)}</span>
                    <span className={`text-[11.5px] ${(s.coin.change['24h'] ?? 0) >= 0 ? 'text-violet-soft' : 'text-ember'}`}>{fmtPct(s.coin.change['24h'])}</span>
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3 text-[11px]">
                    <span className="min-w-0 truncate text-mute">
                      {poolLabel(s.uni!, s.coin.id)} · {fmtUsd(s.uni!.liquidityUsd)}
                    </span>
                    <span className="shrink-0 text-cream transition-transform group-hover:translate-x-0.5">{L('Weave →', '编织 →')}</span>
                  </div>
                </Link>
              ) : (
                <div className="card h-[150px] animate-pulse" />
              )}
            </Reveal>
          ))}
        </div>

        <Reveal className="card mt-3 flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-x-6 gap-y-2 font-mono text-[11.5px] text-mute">
            <span>
              {L('Network', '网络')} <span className="text-cream">Robinhood Chain</span>
            </span>
            <span>
              {L('Chain ID', '链 ID')} <span className="text-cream">{CHAIN_ID}</span>
            </span>
            <span>
              {L('Gas', 'Gas')} <span className="text-cream">ETH</span>
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <AddNetwork />
            <Link href="/markets?kind=stocks" className="chip">
              {L('Every stock token', '全部股票代币')}
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
