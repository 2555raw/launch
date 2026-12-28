'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { useLang } from '@/lib/i18n'
import { SOCIAL, X_URL, GITHUB_URL } from '@/lib/social'
import { KeyCap } from '../KeyCap'
import { ConnectButton } from '../ConnectButton'
import { IntroSky } from './IntroSky'
import { Aurora } from './Aurora'

export function Intro() {
  const { L, lang, setLang } = useLang()
  const router = useRouter()
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    router.prefetch('/dashboard')
  }, [router])

  const enter = useCallback(() => {
    if (leaving) return
    setLeaving(true)
    setTimeout(() => router.push('/dashboard'), 420)
  }, [leaving, router])

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key !== 'Enter' || ['A', 'BUTTON', 'INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return
      e.preventDefault()
      enter()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [enter])

  const chip = 'inline-flex h-[30px] items-center gap-2 rounded-[8px] border border-white/[0.1] bg-[#0c0c10]/70 px-3.5 text-[13px] font-semibold text-white/95 transition-colors hover:border-white/20 hover:bg-[#15151a]/80'

  return (
    <div className={`scope-night fixed inset-0 overflow-hidden bg-[#010102] text-[#f6f1ea] transition-all duration-500 ease-out ${leaving ? 'scale-[1.04] opacity-0' : 'scale-100 opacity-100'}`}>
      <IntroSky className="absolute inset-0 h-full w-full" planet={false} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_110%,rgba(10,30,60,0.55),transparent_60%)]" aria-hidden />
      <Aurora className="absolute inset-0 h-full w-full opacity-90 mix-blend-screen" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(0,0,0,0.6)_100%)]" aria-hidden />
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="film-grain" />
      </div>

      {/* nav */}
      <header className="absolute inset-x-0 top-0 z-10">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between px-5 py-5 sm:px-8">
          <nav className="flex items-center gap-6" aria-label="PURL">
            <Link href="/" aria-label="PURL" className="flex items-center gap-2">
              <KeyCap size={32} />
            </Link>
            <Link href="/markets" className="hidden text-[13px] font-semibold text-white/85 hover:text-white sm:inline">
              {L('Markets', '市场')}
            </Link>
            <Link href="/terminal" className="hidden text-[13px] font-semibold text-white/85 hover:text-white sm:inline">
              {L('Terminal', '终端')}
            </Link>
            <Link href="/docs" className="hidden text-[13px] font-semibold text-white/85 hover:text-white sm:inline">
              {L('Docs', '文档')}
            </Link>
          </nav>
          <ConnectButton />
        </div>
      </header>

      {/* centre */}
      <section className="relative z-10 flex h-full flex-col items-center justify-center px-5 pb-16 pt-16 text-center">
        <div className="intro-in relative mb-5">
                    <KeyCap size={72} className="relative" title="PURL" />
        </div>
        <h1 className="intro-in text-[42px] [animation-delay:150ms] font-semibold leading-[0.98] tracking-[-0.045em] [text-shadow:0_4px_40px_rgba(0,0,0,0.6)] sm:text-[68px]">
          {lang === 'zh' ? (
            <>
              <span className="text-silver">把市场织起来。</span>
              <br />
              <span className="text-white/40">一针一线。</span>
            </>
          ) : (
            <>
              <span className="text-silver">Knit the market.</span>
              <br />
              <span className="text-white/40">Stitch by stitch.</span>
            </>
          )}
        </h1>
        <p className="intro-in mt-6 max-w-[440px] [animation-delay:300ms] text-[15px] leading-snug text-white/85 [text-shadow:0_2px_20px_rgba(0,0,0,0.7)] sm:text-[17px]">
          {L(
            'Weave liquidity across stock tokens and coins on Robinhood Chain: NVIDIA, Apple, Tesla, ETH and more, in one signature.',
            '在 Robinhood Chain 上为股票代币和加密代币编织流动性：NVIDIA、Apple、Tesla、ETH 等，只需一次签名。',
          )}
        </p>
        <div className="intro-in mt-8 flex flex-wrap items-center justify-center gap-3 [animation-delay:450ms]">
          <button onClick={enter} className="inline-flex h-[46px] items-center rounded-[20px] bg-white px-7 text-[15px] font-medium text-[#0a0a0b] transition-colors hover:bg-white/90">
            {L('Explore the markets', '探索市场')}
          </button>
          <Link href="/launch" className="inline-flex h-[46px] items-center rounded-[20px] bg-[rgba(78,88,115,0.55)] px-7 text-[15px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-[rgba(92,103,133,0.65)]">
            {L('Launch a pool', '创建池子')}
          </Link>
        </div>
        <p className="intro-in mt-3 hidden text-[11px] text-white/40 [animation-delay:600ms] sm:block">{L('Press Enter to open the app', '按 Enter 进入应用')}</p>
      </section>

      {/* bottom bar */}
      <footer className="absolute inset-x-0 bottom-0 z-10 border-t border-white/[0.06] bg-gradient-to-t from-[#07070a]/90 to-[#07070a]/40">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-12">
          <span className="text-[13px] text-white/60">{L('© 2026 PURL. All rights reserved.', '© 2026 PURL。保留所有权利。')}</span>
          <div className="flex flex-wrap items-center gap-2">
            <a href={`mailto:${SOCIAL.email}`} className={chip}>
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
                <rect x="1.8" y="3.3" width="12.4" height="9.4" rx="1.6" />
                <path d="M2.3 4.2L8 8.6l5.7-4.4" strokeLinejoin="round" />
              </svg>
              {SOCIAL.email}
            </a>
            <a href={X_URL} target="_blank" rel="noopener noreferrer" className={chip}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
              @{SOCIAL.x}
            </a>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className={chip}>
              <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
              </svg>
              GitHub
            </a>
            <span className="mx-3 h-4 w-px bg-white/10" aria-hidden />
            <div className="flex items-center gap-1.5 text-[12px] font-semibold" role="group" aria-label={L('Language', '语言')}>
              <button onClick={() => setLang('en')} aria-pressed={lang === 'en'} className={lang === 'en' ? 'text-white' : 'text-white/45 hover:text-white/80'}>
                EN
              </button>
              <span className="text-white/30">/</span>
              <button onClick={() => setLang('zh')} aria-pressed={lang === 'zh'} className={lang === 'zh' ? 'text-white' : 'text-white/45 hover:text-white/80'}>
                中文
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
