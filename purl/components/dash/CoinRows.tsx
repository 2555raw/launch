'use client'
import Link from 'next/link'
import type { Coin, Timeframe } from '@/lib/types'
import { fmtPct, fmtPrice, fmtUsd } from '@/lib/format'
import { useLang } from '@/lib/i18n'
import { TokenIcon } from '../TokenIcon'
import { Sparkline } from '../Sparkline'

const sparkFor = (c: Coin, tf: Timeframe) => (tf === '24h' ? c.spark : tf === '6h' ? c.spark.slice(1) : c.spark.slice(2))

export function CoinRows({ coins, tf, empty }: { coins: Coin[]; tf: Timeframe; empty?: string }) {
  const { L } = useLang()
  if (!coins.length) return <p className="py-8 text-center text-[12px] text-mute">{empty ?? L('Nothing to show.', '暂无数据。')}</p>
  return (
    <ul className="divide-y divide-line">
      {coins.map((c) => {
        const chg = c.change[tf]
        const up = (chg ?? 0) >= 0
        return (
          <li key={c.id}>
            <Link href={`/markets?q=${encodeURIComponent(c.symbol)}`} className="group flex items-center gap-3 py-[9px]">
              <TokenIcon src={c.image} symbol={c.symbol} size={24} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12px] font-semibold text-cream group-hover:text-violet-soft">{c.symbol}</div>
                <div className="truncate text-[10.5px] text-mute">
                  {fmtUsd(c.volume[tf])} {L('traded', '成交')}
                </div>
              </div>
              <Sparkline points={sparkFor(c, tf)} up={up} width={52} height={20} className="hidden shrink-0 sm:block" />
              <div className="w-[86px] shrink-0 text-right">
                <div className="num text-[11.5px] text-cream">${fmtPrice(c.priceUsd)}</div>
                <div className={`num text-[10.5px] ${up ? 'text-violet-soft' : 'text-ember-soft'}`}>
                  {up ? '▲' : '▼'} {fmtPct(Math.abs(chg ?? 0)).replace('+', '')}
                </div>
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
