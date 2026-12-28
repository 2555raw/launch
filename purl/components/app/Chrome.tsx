'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { useLang } from '@/lib/i18n'
import { KeyCap } from '../KeyCap'
import { LangModal } from '../LangModal'
import { WalletNotice } from '../WalletNotice'
import { AppShell } from './AppShell'

function DocsTopBar() {
  const { L, openPicker } = useLang()
  return (
    <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-line bg-ink/90 backdrop-blur-md">
      <div className="flex h-full items-center justify-between px-4 sm:px-6">
        <Link href="/docs" className="flex items-center gap-2.5">
          <KeyCap size={24} />
          <span className="text-[15px] font-semibold tracking-[-0.03em]">PURL</span>
          <span className="hidden text-[15px] text-mute sm:inline">{L('Technical docs', '技术文档')}</span>
        </Link>
        <div className="flex items-center gap-2">
          <button onClick={openPicker} className="rounded-lg border border-line bg-ink-2 px-3 py-2 text-[12.5px] text-cream transition-colors hover:bg-ink-3">
            {L('Language', '语言')}
          </button>
          <Link href="/dashboard" className="rounded-lg bg-cream px-3 py-2 text-[12.5px] font-semibold text-ink transition-opacity hover:opacity-90">
            {L('Enter console', '进入控制台')}
          </Link>
        </div>
      </div>
    </header>
  )
}

/** Picks the frame for each route: the intro has none, docs get a top bar, the rest is the app. */
export function Chrome({ children }: { children: ReactNode }) {
  const path = usePathname()
  if (path === '/')
    return (
      <>
        {children}
        <WalletNotice />
      </>
    )
  if (path.startsWith('/docs'))
    return (
      <>
        <DocsTopBar />
        <main id="main">{children}</main>
        <LangModal />
        <WalletNotice />
      </>
    )
  return (
    <>
      <AppShell>{children}</AppShell>
      <LangModal />
      <WalletNotice />
    </>
  )
}
