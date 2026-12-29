'use client'
import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { useLang } from '@/lib/i18n'
import { useTheme } from '@/lib/theme'
import { ConnectButton } from '../ConnectButton'
import { KeyCap } from '../KeyCap'
import { CommandPalette } from './CommandPalette'
import { Notifications } from './Notifications'
import { AlertWatcher } from './AlertWatcher'
import { SidebarBody } from './Sidebar'
import { AppBackground } from './AppBackground'
import { StatusBar } from './StatusBar'
import { ThemePanel } from './ThemePanel'
import { Icon } from './icons'

export function AppShell({ children }: { children: ReactNode }) {
  const { L } = useLang()
  const { theme } = useTheme()
  const path = usePathname()
  const [search, setSearch] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const minimal = theme.sidebar === 'minimal'

  useEffect(() => setDrawer(false), [path])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault()
        setSearch(true)
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-ink-2 focus:px-3 focus:py-2">
        {L('Skip to content', '跳到正文')}
      </a>

      <AppBackground />

      <aside className={`fixed left-2 top-1/2 z-40 hidden max-h-[calc(100svh-120px)] -translate-y-1/2 flex-col rounded-xl border border-line bg-ink-2/60 backdrop-blur-[2px] lg:flex ${minimal ? 'w-[64px]' : 'w-[236px]'}`}>
        <Suspense>
          <SidebarBody minimal={minimal} />
        </Suspense>
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label={L('Menu', '菜单')}>
          <button className="absolute inset-0 bg-ink/70 backdrop-blur-sm" aria-label={L('Close menu', '关闭菜单')} onClick={() => setDrawer(false)} />
          <div className="absolute bottom-3 left-3 top-3 w-[260px] rounded-2xl border border-line bg-ink-2">
            <Suspense>
              <SidebarBody minimal={false} onNavigate={() => setDrawer(false)} />
            </Suspense>
          </div>
        </div>
      )}

      <div className={`fixed right-3 top-3 z-50 flex items-center gap-2 ${minimal ? 'lg:left-[88px]' : 'lg:left-[252px]'} left-3 justify-between lg:justify-end`}>
        <div className="flex items-center gap-2 lg:hidden">
          <button onClick={() => setDrawer(true)} className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-ink-2 text-cream" aria-label={L('Open menu', '打开菜单')}>
            <Icon name="menu" />
          </button>
          <KeyCap size={26} />
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setSearch(true)} className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-ink-2 text-cream/80 transition-colors hover:text-cream" aria-label={L('Search (press /)', '搜索（按 /）')} title={L('Search  /', '搜索  /')}>
            <Icon name="search" />
          </button>
          <Notifications />
          <AlertWatcher />
          <div className="flex h-10 items-center rounded-xl border border-line bg-ink-2 pl-3 pr-1">
            <Icon name="wallet" className="mr-2 text-cream/80" />
            <ConnectButton />
          </div>
        </div>
      </div>

      <main id="main" className={`relative z-10 min-h-screen pb-16 pt-[56px] ${minimal ? 'lg:pl-[80px]' : 'lg:pl-[244px]'}`}>
        <div className="app-zoom">{children}</div>
      </main>

      <StatusBar />
      <ThemePanel />
      <CommandPalette open={search} onClose={() => setSearch(false)} />
    </>
  )
}
