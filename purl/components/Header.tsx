'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useLang } from '@/lib/i18n'
import { NAV } from './nav'
import { Wordmark } from './Logo'
import { ConnectButton } from './ConnectButton'
import { LiveBlock } from './LiveBlock'
import { LangToggle } from './LangToggle'

export function Header() {
  const path = usePathname()
  const { L } = useLang()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 12)
    f()
    window.addEventListener('scroll', f, { passive: true })
    return () => window.removeEventListener('scroll', f)
  }, [])
  useEffect(() => setOpen(false), [path])
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  const active = (href: string) => path === href || path.startsWith(href + '/')

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-cream focus:px-4 focus:py-2 focus:text-ink">
        {L('Skip to content', '跳到正文')}
      </a>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-3 pt-3 sm:pt-[14px]">
        <nav
          aria-label={L('Main', '主导航')}
          className={`pointer-events-auto flex h-[46px] w-full max-w-[1000px] items-center gap-2 rounded-full border pl-4 pr-1.5 transition-all duration-300 ${
            scrolled ? 'border-white/[0.12] bg-ink-2/80 shadow-[0_10px_40px_-10px_rgba(0,0,0,.7)] backdrop-blur-xl' : 'border-white/[0.1] bg-ink-2/50 backdrop-blur-md'
          }`}
        >
          <Link href="/" aria-label="PURL home" className="mr-2 shrink-0 rounded-full">
            <Wordmark />
          </Link>
          <ul className="hidden min-w-0 flex-1 items-center gap-0.5 lg:flex">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  aria-current={active(n.href) ? 'page' : undefined}
                  className={`block whitespace-nowrap rounded-full px-[10px] py-[6px] text-[12px] font-medium transition-colors ${
                    active(n.href) ? 'bg-white/[0.09] text-cream shadow-[inset_0_0_0_1px_rgba(255,240,235,.08)]' : 'text-mute hover:text-cream'
                  }`}
                >
                  {L(n.en, n.zh)}
                </Link>
              </li>
            ))}
          </ul>
          <div className="ml-auto flex items-center gap-2">
            <LiveBlock className="hidden xl:inline-flex" />
            <LangToggle className="hidden sm:inline-flex" />
            <ConnectButton className="hidden sm:block" />
            <button
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? L('Close menu', '关闭菜单') : L('Open menu', '打开菜单')}
              className="grid h-9 w-9 place-items-center rounded-full text-cream hover:bg-white/5 lg:hidden"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
                {open ? <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.6" /> : <path d="M2.5 5.5h13M2.5 12.5h13" stroke="currentColor" strokeWidth="1.6" />}
              </svg>
            </button>
          </div>
        </nav>
      </header>

      <div
        id="mobile-menu"
        className={`fixed inset-0 z-30 bg-ink/95 backdrop-blur-xl transition-opacity duration-300 lg:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        aria-hidden={!open}
      >
        <div className="flex h-full flex-col px-6 pb-8 pt-24">
          <ul className="flex flex-col">
            {NAV.map((n, i) => (
              <li key={n.href} style={{ transitionDelay: open ? `${40 + i * 25}ms` : '0ms' }} className={`transition-all duration-300 ${open ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}>
                <Link
                  href={n.href}
                  tabIndex={open ? 0 : -1}
                  className={`flex items-center justify-between border-b border-line py-3.5 text-[22px] font-medium tracking-[-0.03em] ${active(n.href) ? 'text-cream' : 'text-mute'}`}
                >
                  {L(n.en, n.zh)}
                  <span className="text-[13px] text-dim">→</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-auto flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <LiveBlock />
              <LangToggle />
            </div>
            <ConnectButton full />
          </div>
        </div>
      </div>
    </>
  )
}
