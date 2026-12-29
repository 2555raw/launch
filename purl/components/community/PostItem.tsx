'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useMarket } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { explorerTx } from '@/lib/chain'
import { fmtAmount, timeAgo } from '@/lib/format'
import { api, displayName, useMe, type CommunityPost } from '@/lib/community'
import { Avatar } from './Avatar'
import { TokenIcon } from '../TokenIcon'

export function PostItem({ p }: { p: CommunityPost }) {
  const { L, lang } = useLang()
  const m = useMarket()
  const coin = p.coin ? m.data?.coins.find((c) => c.id.toLowerCase() === p.coin) : null
  const sym = coin?.symbol ?? (p.coin === 'eth' ? 'ETH' : '…')
  const buy = p.side === 'buy'
  return (
    <li className="group flex gap-3 border-b border-line px-4 py-3.5 transition-colors hover:bg-white/[0.015]">
      <Link href={`/profile/${p.address}`} className="shrink-0">
        <Avatar src={p.avatar} seed={p.address} size={38} className="rounded-[10px]" />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2 text-[13px]">
          <Link href={`/profile/${p.address}`} className="truncate font-semibold text-cream hover:underline">
            {displayName(p)}
          </Link>
          {p.handle && p.name && <span className="truncate text-[12px] text-mute">@{p.handle}</span>}
          {!!p.reports && <span className="shrink-0 rounded bg-[#f59e0b]/15 px-1.5 text-[10.5px] font-semibold text-[#fbbf24]">{p.reports} {p.reports === 1 ? 'report' : 'reports'}{p.hidden ? ' · hidden' : ''}</span>}
          <span className="ml-auto shrink-0 text-[11.5px] text-dim">{timeAgo(p.at * 1000, lang)}</span>
          <PostMenu p={p} />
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

/** ⋯ menu: delete your own post, report someone else's, or (admins) hide and restore. */
function PostMenu({ p }: { p: CommunityPost }) {
  const { L } = useLang()
  const me = useMe()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const off = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', off)
    return () => document.removeEventListener('mousedown', off)
  }, [open])
  const addr = me.data?.address?.toLowerCase()
  if (!addr) return null
  const mine = addr === p.address.toLowerCase()
  const admin = !!me.data?.admin
  const run = async (f: () => Promise<unknown>, done: string) => {
    setOpen(false)
    try {
      await f()
      setNote(done)
      qc.invalidateQueries({ queryKey: ['feed'] })
    } catch (e) {
      setNote((e as Error).message)
    }
    setTimeout(() => setNote(null), 3000)
  }
  const item = 'block w-full px-3 py-2 text-left text-[12.5px] text-cream/85 hover:bg-white/[0.06]'
  return (
    <div ref={box} className="relative shrink-0">
      <button
        onClick={() => setOpen(!open)}
        aria-label={L('Post options', '帖子选项')}
        className={`-my-1 grid h-6 w-6 place-items-center rounded-md text-mute transition hover:bg-white/[0.06] hover:text-cream ${open ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'}`}
      >
        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
          <circle cx="3" cy="8" r="1.4" />
          <circle cx="8" cy="8" r="1.4" />
          <circle cx="13" cy="8" r="1.4" />
        </svg>
      </button>
      {note && <span className="absolute right-0 top-7 z-20 whitespace-nowrap rounded-md border border-line bg-ink-2 px-2 py-1 text-[11px] text-cream/80">{note}</span>}
      {open && (
        <div role="menu" className="absolute right-0 top-7 z-30 w-48 overflow-hidden rounded-xl border border-line bg-ink-2 py-1 shadow-2xl">
          {mine && (
            <button role="menuitem" className={`${item} text-[#f87171]`} onClick={() => confirm(L('Delete this for good?', '确定永久删除吗？')) && run(() => api.send(`/api/feed?id=${p.id}`, 'DELETE', {}), L('Deleted', '已删除'))}>
              {L('Delete', '删除')}
            </button>
          )}
          {!mine &&
            (['spam', 'scam', 'abuse'] as const).map((r) => (
              <button key={r} role="menuitem" className={item} onClick={() => run(() => api.send('/api/report', 'POST', { id: p.id, reason: r }), L('Reported. Thanks.', '已举报，谢谢。'))}>
                {r === 'spam' ? L('Report as spam', '举报垃圾信息') : r === 'scam' ? L('Report a scam', '举报诈骗') : L('Report abuse', '举报辱骂')}
              </button>
            ))}
          {admin && !mine && (
            <button role="menuitem" className={`${item} border-t border-line`} onClick={() => run(() => api.send(`/api/feed?id=${p.id}${p.hidden ? '&restore=1' : ''}`, 'DELETE', {}), p.hidden ? L('Restored', '已恢复') : L('Hidden', '已隐藏'))}>
              {p.hidden ? L('Restore (admin)', '恢复（管理员）') : L('Hide for everyone (admin)', '对所有人隐藏（管理员）')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
