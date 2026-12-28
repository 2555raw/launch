'use client'
import Link from 'next/link'
import { useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { TokenIcon } from '../TokenIcon'

/** Real logos of what trades on Robinhood Chain, scrolling, with soft edges. */
export function LogoStrip() {
  const { L } = useLang()
  const m = useMarket()
  const coins = m.data?.coins ?? []
  const stocks = coins.filter((c) => c.isStock)
  const majors = coins.filter((c) => !c.isStock && c.image && c.liquidityUsd > 50_000).slice(0, 6)
  const list = [...stocks, ...majors].slice(0, 22)
  return (
    <div className="mx-auto mt-10 w-full max-w-[1100px]">
      <p className="text-[13px] text-white/55">
        {m.data
          ? L(`${stocks.length} stock tokens and ${coins.length - stocks.length} coins, live on Robinhood Chain.`, `Robinhood Chain 上实时交易的 ${stocks.length} 个股票代币和 ${coins.length - stocks.length} 个加密代币。`)
          : L('Stock tokens and coins, live on Robinhood Chain.', 'Robinhood Chain 上实时交易的股票代币和加密代币。')}
      </p>
      <div className="group relative mt-5 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_14%,#000_86%,transparent)]" aria-label={L('Listed on Robinhood Chain', 'Robinhood Chain 上已收录')}>
        {list.length ? (
          <ul className="flex w-max animate-marquee gap-10 group-hover:[animation-play-state:paused]">
            {[...list, ...list].map((c, i) => (
              <li key={`${c.id}-${i}`} aria-hidden={i >= list.length} className="flex shrink-0 items-center gap-2.5">
                <TokenIcon src={c.image} symbol={c.symbol} size={20} />
                <span className="whitespace-nowrap text-[15px] font-semibold text-white/80">{c.isStock ? c.name.split(/[ ,]/)[0].replace(/\.$/, '') : c.symbol}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="h-6" />
        )}
      </div>
      <Link href="/markets" className="mt-6 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-white hover:text-white/80">
        {L('Explore all markets', '浏览全部市场')} <span aria-hidden>→</span>
      </Link>
    </div>
  )
}
