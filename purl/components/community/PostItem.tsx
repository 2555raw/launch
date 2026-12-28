'use client'
import Link from 'next/link'
import { useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { explorerTx } from '@/lib/chain'
import { fmtAmount, timeAgo } from '@/lib/format'
import { displayName, type CommunityPost } from '@/lib/community'
import { Avatar } from './Avatar'
import { TokenIcon } from '../TokenIcon'

export function PostItem({ p }: { p: CommunityPost }) {
  const { L, lang } = useLang()
  const m = useMarket()
  const coin = p.coin ? m.data?.coins.find((c) => c.id.toLowerCase() === p.coin) : null
  const sym = coin?.symbol ?? (p.coin === 'eth' ? 'ETH' : '…')
  const buy = p.side === 'buy'
  return (
    <li className="flex gap-3 border-b border-line px-4 py-3.5 transition-colors hover:bg-white/[0.015]">
      <Link href={`/profile/${p.address}`} className="shrink-0">
        <Avatar src={p.avatar} seed={p.address} size={38} className="rounded-[10px]" />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2 text-[13px]">
          <Link href={`/profile/${p.address}`} className="truncate font-semibold text-cream hover:underline">
            {displayName(p)}
          </Link>
          {p.handle && p.name && <span className="truncate text-[12px] text-mute">@{p.handle}</span>}
          <span className="ml-auto shrink-0 text-[11.5px] text-dim">{timeAgo(p.at * 1000, lang)}</span>
        </div>
        {p.kind === 'post' ? (
          <p className="mt-1 whitespace-pre-wrap break-words text-[13.5px] leading-relaxed text-cream/90">{p.body}</p>
        ) : (
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px]">
            <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${buy ? 'bg-[#22c55e]/15 text-[#4ade80]' : 'bg-[#ef4444]/15 text-[#f87171]'}`}>{buy ? L('Bought', '买入') : L('Sold', '卖出')}</span>
            <Link href={`/coin/${p.coin}`} className="flex items-center gap-1.5 font-semibold text-cream hover:underline">
              <TokenIcon src={coin?.image ?? (p.coin === 'eth' ? '/logos/eth.svg' : null)} symbol={sym} size={18} />
              <span className="num">{fmtAmount(p.amount ?? 0, 4)}</span> {sym}
            </Link>
            <span className="num text-mute">
              {buy ? L('for', '花费') : L('for', '换得')} {fmtAmount(p.paid ?? 0, 6)} {p.paySym}
            </span>
            {p.tx && (
              <a href={explorerTx(p.tx)} target="_blank" rel="noopener noreferrer" className="text-[11.5px] text-dim hover:text-cream">
                tx ↗
              </a>
            )}
          </div>
        )}
      </div>
    </li>
  )
}
