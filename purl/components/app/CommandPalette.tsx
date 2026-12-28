'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { isAddress } from 'viem'
import { useLang } from '@/lib/i18n'
import { useMarket } from '@/lib/hooks'
import { fmtPct, fmtPrice } from '@/lib/format'
import { DOCS } from '@/lib/docs'
import { TokenIcon } from '../TokenIcon'
import { APP_NAV } from './appNav'
import { Icon } from './icons'

type Hit = { key: string; label: string; sub?: string; href: string; icon?: React.ReactNode }

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { L } = useLang()
  const router = useRouter()
  const m = useMarket()
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQ('')
      setI(0)
      setTimeout(() => input.current?.focus(), 20)
    }
  }, [open])

  const hits = useMemo<Hit[]>(() => {
    const s = q.trim().toLowerCase()
    const pages: Hit[] = APP_NAV.flatMap((g) => g.items).map((it) => ({ key: it.href, label: L(it.en, it.zh), sub: L('Page', '页面'), href: it.href, icon: <Icon name={it.icon} /> }))
    const docs: Hit[] = DOCS.map((d) => ({ key: 'doc-' + d.slug, label: L(d.title.en, d.title.zh), sub: L('Docs', '文档'), href: `/docs/${d.slug}`, icon: <Icon name="docs" /> }))
    const pools = new Map((m.data?.pools ?? []).map((p) => [p.address, p]))
    const coins: Hit[] = (m.data?.coins ?? []).map((c) => {
      const uni = c.pools.map((a) => pools.get(a)).find((p) => p?.isUniV3)
      return {
        key: 'coin-' + c.id,
        label: `${c.symbol} · ${c.name}`,
        sub: `$${fmtPrice(c.priceUsd)} ${fmtPct(c.change['24h'])}`,
        href: uni ? `/terminal?pool=${uni.address}` : `/markets?q=${encodeURIComponent(c.symbol)}`,
        icon: <TokenIcon src={c.image} symbol={c.symbol} size={18} />,
      }
    })
    if (isAddress(s)) return [{ key: 'addr', label: L('Open wallet profile', '打开钱包主页'), sub: s, href: `/profile/${s}`, icon: <Icon name="wallet" /> }]
    if (!s) return [...pages.slice(0, 8), ...coins.slice(0, 6)]
    const f = (h: Hit) => h.label.toLowerCase().includes(s) || h.key.toLowerCase().includes(s)
    return [...coins.filter(f).slice(0, 8), ...pages.filter(f), ...docs.filter(f).slice(0, 5)]
  }, [q, m.data, L])

  if (!open) return null
  const go = (h?: Hit) => {
    if (!h) return
    onClose()
    router.push(h.href)
  }
  return (
    <div className="fixed inset-0 z-[96] flex items-start justify-center bg-ink/60 px-4 pt-[12vh] backdrop-blur-md" role="dialog" aria-modal="true" aria-label={L('Search', '搜索')} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-[560px] overflow-hidden rounded-xl border border-line bg-ink-2 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.85)]">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Icon name="search" className="text-mute" />
          <input
            ref={input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setI(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              if (e.key === 'ArrowDown') (e.preventDefault(), setI((x) => Math.min(hits.length - 1, x + 1)))
              if (e.key === 'ArrowUp') (e.preventDefault(), setI((x) => Math.max(0, x - 1)))
              if (e.key === 'Enter') go(hits[i])
            }}
            placeholder={L('Search coins, stocks, pages, docs or paste a wallet…', '搜索代币、股票、页面、文档，或粘贴钱包地址…')}
            className="h-12 flex-1 bg-transparent text-[13.5px] text-cream outline-none placeholder:text-dim"
            aria-label={L('Search', '搜索')}
          />
          <kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-[10px] text-dim">Esc</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-1.5" role="listbox">
          {hits.map((h, k) => (
            <li key={h.key} role="option" aria-selected={k === i}>
              <button onMouseEnter={() => setI(k)} onClick={() => go(h)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[12.5px] ${k === i ? 'bg-white/[0.07] text-cream' : 'text-cream/80'}`}>
                <span className="grid w-5 place-items-center text-mute">{h.icon}</span>
                <span className="min-w-0 flex-1 truncate">{h.label}</span>
                {h.sub && <span className="shrink-0 font-mono text-[10.5px] text-dim">{h.sub}</span>}
              </button>
            </li>
          ))}
          {!hits.length && <li className="px-3 py-6 text-center text-[12px] text-dim">{L('Nothing matches.', '没有匹配项。')}</li>}
        </ul>
      </div>
    </div>
  )
}
