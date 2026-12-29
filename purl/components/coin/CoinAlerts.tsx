'use client'
import { useEffect, useRef, useState } from 'react'
import { useLang } from '@/lib/i18n'
import { askNotify, useAlerts, useFollows } from '@/lib/alerts'
import { fmtPrice } from '@/lib/format'
import type { Coin } from '@/lib/types'

/** Follow a coin and set price alerts on it, from its chart page. */
export function CoinAlerts({ coin }: { coin: Coin }) {
  const { L } = useLang()
  const [follows, setFollows] = useFollows()
  const [alerts, setAlerts] = useAlerts()
  const [open, setOpen] = useState(false)
  const [price, setPrice] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const following = follows.includes(coin.id)
  const mine = alerts.filter((a) => a.coin === coin.id)

  useEffect(() => {
    if (!open) return
    setPrice(fmtPrice(coin.priceUsd * 1.05).replace(/,/g, ''))
    const off = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', off)
    return () => document.removeEventListener('mousedown', off)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const target = Number(price.replace(',', '.'))
  const valid = target > 0 && Math.abs(target / coin.priceUsd - 1) > 0.0005
  const dir: 'above' | 'below' = target >= coin.priceUsd ? 'above' : 'below'
  const add = () => {
    if (!valid) return
    askNotify()
    setAlerts((l) => [...l, { id: `${coin.id}-${Date.now()}`, coin: coin.id, symbol: coin.symbol, dir, price: target, at: Date.now() }])
    setOpen(false)
  }
  const btn = 'flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-[12px] font-medium transition-colors'

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        onClick={() => {
          if (!following) askNotify()
          setFollows((l) => (l.includes(coin.id) ? l.filter((x) => x !== coin.id) : [...l, coin.id]))
        }}
        aria-pressed={following}
        title={L('Get notified when anyone buys or sells it on PURL', '有人在 PURL 买卖时通知你')}
        className={`${btn} ${following ? 'border-white/25 bg-white/[0.08] text-cream' : 'text-mute hover:text-cream'}`}
      >
        <svg width="13" height="13" viewBox="0 0 16 16" fill={following ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden>
          <path d="M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z" />
        </svg>
        {following ? L('Following', '已关注') : L('Follow', '关注')}
      </button>
      <div ref={box} className="relative">
        <button onClick={() => setOpen(!open)} aria-expanded={open} className={`${btn} ${mine.length ? 'text-cream' : 'text-mute hover:text-cream'}`}>
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 6.5a4 4 0 0 1 8 0v3l1.2 2H2.8L4 9.5zM6.5 13.5a1.6 1.6 0 0 0 3 0" />
          </svg>
          {L('Price alert', '价格提醒')}
          {mine.length > 0 && <span className="num rounded bg-white/[0.1] px-1 text-[10.5px]">{mine.length}</span>}
        </button>
        {open && (
          <div className="absolute left-0 top-10 z-40 w-[min(280px,calc(100vw-120px))] sm:left-auto sm:right-0 sm:w-[280px] rounded-xl border border-line bg-ink-2 p-3 shadow-2xl">
            <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-mute">{L(`Alert me when ${coin.symbol} is`, `当 ${coin.symbol} 价格`)}</div>
            <div className="mt-2 flex items-center gap-2">
              <span className={`shrink-0 rounded-md px-2 py-1 text-[11.5px] font-semibold ${dir === 'above' ? 'bg-[#22c55e]/15 text-[#4ade80]' : 'bg-[#ef4444]/15 text-[#f87171]'}`}>{dir === 'above' ? L('Above', '高于') : L('Below', '低于')}</span>
              <div className="flex min-w-0 flex-1 items-center rounded-lg border border-line bg-ink/60 px-2">
                <span className="text-[13px] text-mute">$</span>
                <input autoFocus inputMode="decimal" value={price} onChange={(e) => /^[0-9]*[.,]?[0-9]*$/.test(e.target.value) && setPrice(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} className="num h-8 min-w-0 flex-1 bg-transparent pl-1 text-[13px] text-cream outline-none" aria-label={L('Alert price', '提醒价格')} />
              </div>
            </div>
            <div className="mt-2 flex gap-1">
              {[-10, -5, 5, 10].map((p) => (
                <button key={p} onClick={() => setPrice(fmtPrice(coin.priceUsd * (1 + p / 100)).replace(/,/g, ''))} className="num flex-1 rounded-md border border-line py-1 text-[11px] text-mute hover:text-cream">
                  {p > 0 ? '+' : ''}
                  {p}%
                </button>
              ))}
            </div>
            <button onClick={add} disabled={!valid} className="btn-primary mt-3 w-full justify-center disabled:opacity-40">
              {L('Set alert', '设置提醒')}
            </button>
            {mine.length > 0 && (
              <ul className="mt-3 border-t border-line pt-2">
                {mine.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-1 text-[12px]">
                    <span className="num text-cream/85">
                      {a.dir === 'above' ? '≥' : '≤'} ${fmtPrice(a.price)}
                    </span>
                    <button onClick={() => setAlerts((l) => l.filter((x) => x.id !== a.id))} className="text-[11px] text-mute hover:text-[#f87171]">
                      {L('Remove', '删除')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[10.5px] leading-snug text-dim">{L('Alerts live in this browser and fire while PURL is open in any tab.', '提醒保存在此浏览器中，只要任一标签页打开 PURL 就会触发。')}</p>
          </div>
        )}
      </div>
    </div>
  )
}
