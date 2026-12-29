'use client'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLang } from '@/lib/i18n'
import { useMarket } from '@/lib/hooks'
import { usePositions } from '@/lib/positions'
import { useWallet } from '@/lib/wallet'
import { fmtPct, fmtPrice } from '@/lib/format'
import { Icon } from './icons'
import { useInbox } from '@/lib/alerts'

type Note = { id: string; title: string; body: string; href: string; tone: 'up' | 'down' | 'warn' }
const SEEN = 'purl.seen'

/** Your price alerts and trades in coins you follow, positions that left their range, and coins that moved hard in the last hour. */
export function Notifications() {
  const { L } = useLang()
  const m = useMarket()
  const w = useWallet()
  const pos = usePositions(w.address)
  const [inbox, setInbox] = useInbox()
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState<string[]>([])
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      setSeen(JSON.parse(localStorage.getItem(SEEN) || '[]'))
    } catch {}
  }, [])
  useEffect(() => {
    if (!open) return
    const f = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', f)
    document.addEventListener('keydown', k)
    return () => {
      document.removeEventListener('mousedown', f)
      document.removeEventListener('keydown', k)
    }
  }, [open])

  const notes = useMemo<Note[]>(() => {
    const out: Note[] = inbox.map((n) => ({ id: n.id, title: n.title, body: n.body, href: n.href, tone: n.tone }))
    for (const p of pos.data ?? []) {
      if (p.liquidity === 0n || (p.tick >= p.tickLower && p.tick < p.tickUpper)) continue
      const sym = (s: string) => s.replace('WETH', 'ETH')
      out.push({
        id: `pos-${p.id}-${p.tick >= p.tickUpper ? 'up' : 'down'}`,
        title: L(`Position #${p.id} is out of range`, `仓位 #${p.id} 已超出区间`),
        body: `${sym(p.token0.symbol)} / ${sym(p.token1.symbol)} · ${L('earning no fees until price returns', '价格回到区间前不赚取手续费')}`,
        href: '/positions',
        tone: 'warn',
      })
    }
    const hour = Math.floor(Date.now() / 3_600_000)
    for (const c of m.data?.coins ?? []) {
      const ch = c.change['1h']
      if (ch == null || Math.abs(ch) < 8 || c.volume['1h'] < 5_000) continue
      out.push({
        id: `move-${c.id}-${hour}-${ch > 0 ? 'u' : 'd'}`,
        title: `${c.symbol} ${fmtPct(ch)} ${L('in an hour', '1 小时内')}`,
        body: `$${fmtPrice(c.priceUsd)} · ${c.isStock ? L('stock token', '股票代币') : L('coin', '代币')}`,
        href: `/markets?q=${encodeURIComponent(c.symbol)}`,
        tone: ch > 0 ? 'up' : 'down',
      })
      if (out.length > 14) break
    }
    return out
  }, [pos.data, m.data, L, inbox])

  const unread = notes.filter((n) => !seen.includes(n.id)).length
  const markAll = () => {
    const ids = Array.from(new Set([...seen, ...notes.map((n) => n.id)])).slice(-300)
    setSeen(ids)
    localStorage.setItem(SEEN, JSON.stringify(ids))
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={L(`Notifications, ${unread} new`, `通知，${unread} 条新消息`)}
        className="relative grid h-10 w-10 place-items-center rounded-xl border border-line bg-ink-2 text-cream/80 transition-colors hover:text-cream"
      >
        <Icon name="bell" />
        {unread > 0 && <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-yarn-orange" />}
      </button>
      {open && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-[320px] overflow-hidden rounded-xl border border-line bg-ink-2 shadow-2xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <span className="text-[12px] font-semibold uppercase tracking-[0.06em]">{L('Notifications', '通知')}</span>
            <span className="flex gap-3">
              {unread > 0 && (
                <button onClick={markAll} className="text-[11px] text-mute hover:text-cream">
                  {L('Mark all read', '全部已读')}
                </button>
              )}
              {inbox.length > 0 && (
                <button onClick={() => setInbox(() => [])} className="text-[11px] text-mute hover:text-cream">
                  {L('Clear', '清空')}
                </button>
              )}
            </span>
          </div>
          <ul className="max-h-[360px] overflow-y-auto">
            {notes.map((n) => (
              <li key={n.id}>
                <Link href={n.href} onClick={() => setOpen(false)} className="flex gap-3 border-b border-line px-4 py-3 last:border-0 hover:bg-white/[0.03]">
                  <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${seen.includes(n.id) ? 'bg-transparent' : n.tone === 'warn' ? 'bg-yarn-orange' : n.tone === 'up' ? 'bg-violet' : 'bg-ember'}`} />
                  <span className="min-w-0">
                    <span className="block truncate text-[12.5px] text-cream">{n.title}</span>
                    <span className="block truncate text-[11px] text-mute">{n.body}</span>
                  </span>
                </Link>
              </li>
            ))}
            {!notes.length && <li className="px-4 py-8 text-center text-[12px] text-dim">{L('Nothing new. Your price alerts, trades in coins you follow, out-of-range positions and big moves show up here.', '暂无新消息。你的价格提醒、关注币种的交易、超出区间的仓位和大幅波动会显示在这里。')}</li>}
          </ul>
        </div>
      )}
    </div>
  )
}
