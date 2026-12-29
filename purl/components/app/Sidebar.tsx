'use client'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { useLang } from '@/lib/i18n'
import { useTheme } from '@/lib/theme'
import { addRobinhoodChain } from '@/lib/network'
import { useWallet } from '@/lib/wallet'
import { useMe } from '@/lib/community'
import { KeyCap } from '../KeyCap'
import { APP_NAV, type NavItem } from './appNav'
import { Icon } from './icons'

function useActive() {
  const path = usePathname()
  const params = useSearchParams()
  return (it: NavItem) => {
    const [p, q] = it.href.split('?')
    if (q) return path === p && params.toString() === q
    if (p === '/markets') return path === p && params.get('kind') !== 'stocks' && params.get('kind') !== 'cn'
    return path === p || (p !== '/' && path.startsWith(p + '/'))
  }
}

export function SidebarBody({ minimal, onNavigate }: { minimal: boolean; onNavigate?: () => void }) {
  const { L } = useLang()
  const { set } = useTheme()
  const w = useWallet()
  const active = useActive()
  const me = useMe()
  const [net, setNet] = useState<'idle' | 'busy' | 'ok'>('idle')
  const item = 'relative flex items-center gap-3 rounded-lg text-[13px] font-medium transition-colors'
  const pad = minimal ? 'h-10 w-10 justify-center' : 'px-2.5 py-[7px]'

  return (
    <nav aria-label={L('App', '应用')} className="flex h-full min-h-0 flex-col">
      <Link href="/" onClick={onNavigate} className={`mx-2 flex items-center gap-2 border-b border-line ${minimal ? 'justify-center py-3.5' : 'px-2 py-3.5'}`} aria-label="PURL">
        <KeyCap size={22} />
        {!minimal && <span className="text-[15px] font-bold tracking-[-0.02em]">PURL</span>}
      </Link>
      <div className={`min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] ${minimal ? 'px-2 py-2' : 'px-2 py-2'}`}>
        {APP_NAV.map((g) => (
          <div key={g.en} className="mb-2">
            {minimal ? <div className="mx-auto my-2 h-px w-6 bg-line" /> : <div className="px-2.5 pb-2.5 pt-3 text-[11px] font-medium uppercase tracking-[0.1em] text-mute">{L(g.en, g.zh)}</div>}
            <ul className="flex flex-col gap-0.5">
              {g.items.map((it) => {
                const on = active(it)
                return (
                  <li key={it.href} className={minimal ? 'flex justify-center' : ''}>
                    <Link
                      href={it.href}
                      onClick={onNavigate}
                      aria-current={on ? 'page' : undefined}
                      title={minimal ? L(it.en, it.zh) : undefined}
                      className={`${item} ${pad} ${on ? 'bg-white/[0.1] font-semibold text-cream' : 'text-cream/85 hover:bg-white/[0.04] hover:text-cream'}`}
                    >
                      {on && <span className={`absolute top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-[#4ade80] shadow-[0_0_10px_rgba(74,222,128,0.6)] ${minimal ? '-left-[17px]' : '-left-[17px]'}`} aria-hidden />}
                      <Icon name={it.icon} />
                      {!minimal && <span className="truncate">{L(it.en, it.zh)}</span>}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className={`mx-2 flex flex-col gap-0.5 border-t border-line ${minimal ? 'items-center py-2' : 'py-2'}`}>
        {me.data?.admin && (
          <Link href="/admin" onClick={onNavigate} title={minimal ? L('Admin', '管理') : undefined} className={`${item} ${pad} ${active({ href: '/admin', en: '', zh: '', icon: 'stats' }) ? 'bg-white/[0.1] text-cream' : 'text-cream/85 hover:bg-white/[0.04] hover:text-cream'}`}>
            <Icon name="stats" />
            {!minimal && <span className="truncate">{L('Admin · visits and errors', '管理 · 访问与错误')}</span>}
          </Link>
        )}
        <button
          className={`${item} ${pad} text-cream/85 hover:bg-white/[0.04] hover:text-cream`}
          title={L('Add or switch to Robinhood Chain in your wallet', '在钱包中添加或切换到 Robinhood Chain')}
          onClick={async () => {
            setNet('busy')
            const r = await addRobinhoodChain()
            if (r === 'no-wallet') {
              setNet('idle')
              w.connect()
            } else setNet(r === 'added' ? 'ok' : 'idle')
          }}
        >
          <Icon name="network" />
          {!minimal && (
            <span className="flex-1 text-left">{net === 'busy' ? '…' : L('Network', '网络')}</span>
          )}
        </button>
        <button className={`${item} ${pad} hidden text-cream/85 hover:bg-white/[0.04] hover:text-cream lg:flex`} onClick={() => set({ sidebar: minimal ? 'expanded' : 'minimal' })} title={minimal ? L('Expand', '展开') : undefined}>
          <Icon name={minimal ? 'expand' : 'putaway'} />
          {!minimal && L('Put away', '收起')}
        </button>
      </div>
    </nav>
  )
}
