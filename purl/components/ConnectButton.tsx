'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useWallet } from '@/lib/wallet'
import { useLang } from '@/lib/i18n'
import { CHAIN_ID, explorerAddr, shortAddr } from '@/lib/chain'
import { KnitAvatar } from './Knit'

export function ConnectButton({ className = '', full = false }: { className?: string; full?: boolean }) {
  const w = useWallet()
  const { L } = useLang()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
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

  if (!w.address)
    return (
      <button onClick={() => w.connect()} disabled={w.connecting} className={`btn-primary ${full ? 'w-full justify-center' : ''} ${className}`}>
        {w.connecting ? L('Connecting…', '连接中…') : L('Connect wallet', '连接钱包')}
      </button>
    )

  const wrong = w.chainId !== CHAIN_ID
  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`inline-flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 font-mono text-[11.5px] transition-colors ${
          wrong ? 'border-ember/50 bg-ember/10 text-ember-soft' : 'border-line bg-ink-3 text-cream hover:bg-ink-4'
        } ${full ? 'w-full' : ''}`}
      >
        <KnitAvatar seed={w.address} size={22} className="rounded-full" />
        {wrong ? L('Wrong network', '网络错误') : shortAddr(w.address)}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 overflow-hidden rounded-2xl border border-line bg-ink-2/95 p-1.5 shadow-2xl backdrop-blur-xl">
          {wrong && (
            <button role="menuitem" onClick={() => w.ensureChain().then(() => setOpen(false)).catch(() => {})} className="menu-item text-ember-soft">
              {L('Switch to Robinhood Chain', '切换到 Robinhood Chain')}
            </button>
          )}
          <Link role="menuitem" href={`/profile/${w.address}`} onClick={() => setOpen(false)} className="menu-item">
            {L('Your profile', '个人主页')}
          </Link>
          <Link role="menuitem" href="/positions" onClick={() => setOpen(false)} className="menu-item">
            {L('Your positions', '你的仓位')}
          </Link>
          <a role="menuitem" href={explorerAddr(w.address)} target="_blank" rel="noopener noreferrer" className="menu-item">
            {L('View on explorer', '在浏览器中查看')} ↗
          </a>
          <button role="menuitem" onClick={() => navigator.clipboard?.writeText(w.address!).then(() => setOpen(false))} className="menu-item">
            {L('Copy address', '复制地址')}
          </button>
          <div className="my-1 h-px bg-line" />
          <button
            role="menuitem"
            onClick={() => {
              w.disconnect()
              setOpen(false)
            }}
            className="menu-item text-mute"
          >
            {L('Disconnect', '断开连接')}
          </button>
        </div>
      )}
    </div>
  )
}
