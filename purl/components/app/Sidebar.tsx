'use client'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { useLang } from '@/lib/i18n'
import { useTheme } from '@/lib/theme'
import { addRobinhoodChain } from '@/lib/network'
import { useWallet } from '@/lib/wallet'
import { KeyCap } from '../KeyCap'
import { APP_NAV, type NavItem } from './appNav'
import { Icon } from './icons'

function useActive() {
  const path = usePathname()
  const params = useSearchParams()
  return (it: NavItem) => {
    const [p, q] = it.href.split('?')
    if (q) return path === p && params.toString() === q
    if (p === '/markets') return path === p && params.get('kind') !== 'stocks'
    return path === p || (p !== '/' && path.startsWith(p + '/'))
  }
}

export function SidebarBody({ minimal, onNavigate }: { minimal: boolean; onNavigate?: () => void }) {
  const { L } = useLang()
  const { set } = useTheme()
  const w = useWallet()
  const active = useActive()
  const [net, setNet] = useState<'idle' | 'busy' | 'ok'>('idle')
  const item = 'relative flex items-center gap-3 rounded-lg text-[12.5px] transition-colors'
  const pad = minimal ? 'h-10 w-10 justify-center' : 'px-2.5 py-2'

  return (
    <nav aria-label={L('App', '应用')} className="flex h-full flex-col">
      <Link href="/" onClick={onNavigate} className={`flex items-center gap-2.5 border-b border-line ${minimal ? 'justify-center py-4' : 'px-4 py-4'}`} aria-label="PURL">
        <KeyCap size={26} />
        {!minimal && <span className="text-[15px] font-semibold tracking-[-0.03em]">PURL</span>}
      </Link>
      <div className={`min-h-0 flex-1 overflow-y-auto ${minimal ? 'px-2 py-3' : 'px-2.5 py-3'}`}>
        {APP_NAV.map((g) => (
          <div key={g.en} className="mb-3">
            {minimal ? <div className="mx-auto my-2 h-px w-6 bg-line" /> : <div className="px-2.5 pb-2 pt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-dim">{L(g.en, g.zh)}</div>}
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
                      className={`${item} ${pad} ${on ? 'bg-white/[0.08] font-semibold text-cream' : 'text-cream/70 hover:bg-white/[0.04] hover:text-cream'}`}
                    >
                      {on && <span className={`absolute top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-cream ${minimal ? '-left-2' : '-left-2.5'}`} aria-hidden />}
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
      <div className={`flex flex-col gap-0.5 border-t border-line ${minimal ? 'items-center px-2 py-2' : 'px-2.5 py-2'}`}>
        <button
          className={`${item} ${pad} text-cream/70 hover:bg-white/[0.04] hover:text-cream`}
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
            <span className="flex flex-1 items-center justify-between gap-2">
              {L('Network', '网络')}
              <span className="flex items-center gap-1.5 font-mono text-[10px] text-mute">
                <span className={`h-1.5 w-1.5 rounded-full ${net === 'ok' ? 'bg-yarn-lime' : 'bg-yarn-orange'}`} />
                {net === 'busy' ? '…' : 'Robinhood'}
              </span>
            </span>
          )}
        </button>
        <button className={`${item} ${pad} hidden text-cream/70 hover:bg-white/[0.04] hover:text-cream lg:flex`} onClick={() => set({ sidebar: minimal ? 'expanded' : 'minimal' })} title={minimal ? L('Expand', '展开') : undefined}>
          <Icon name={minimal ? 'expand' : 'putaway'} />
          {!minimal && L('Put away', '收起')}
        </button>
      </div>
    </nav>
  )
}
