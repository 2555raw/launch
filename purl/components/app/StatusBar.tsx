'use client'
import Link from 'next/link'
import { useChain } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { useTheme } from '@/lib/theme'
import { EXPLORER, explorerBlock } from '@/lib/chain'
import { fmtInt } from '@/lib/format'
import { Icon } from './icons'
import { EthTicker } from './EthTicker'
import { SOCIAL, X_URL, GITHUB_URL } from '@/lib/social'

export function StatusBar() {
  const { L, lang, openPicker } = useLang()
  const { panelOpen, setPanelOpen } = useTheme()
  const c = useChain()
  const live = !!c.data && !c.isError
  const link = 'whitespace-nowrap text-cream/70 transition-colors hover:text-cream'
  return (
    <footer className="fixed inset-x-0 bottom-0 z-[60] h-9 border-t border-line bg-ink/85 backdrop-blur-md">
      <div className="flex h-full items-center justify-between gap-3 overflow-x-auto px-3 sm:justify-end sm:gap-4 sm:px-4 text-[11.5px] [scrollbar-width:none]">
        <EthTicker />
        <span className="h-3.5 w-px shrink-0 bg-line" aria-hidden />
        <a href={c.data ? explorerBlock(c.data.block) : EXPLORER} target="_blank" rel="noopener noreferrer" className="flex shrink-0 items-center gap-1.5 font-semibold" title={c.data ? `${L('Block', '区块')} ${fmtInt(c.data.block)}` : undefined}>
          <span className={`h-1.5 w-1.5 rounded-full ${live ? 'animate-pulseDot bg-[#22c55e]' : 'bg-dim'}`} />
          <span className={live ? 'text-[#22c55e]' : 'text-mute'}>{live ? L('Live', '在线') : L('Connecting', '连接中')}</span>
        </a>
        <a href={X_URL} target="_blank" rel="noopener noreferrer" className={`${link} hidden shrink-0 sm:inline`} aria-label={`X @${SOCIAL.x}`} title={`@${SOCIAL.x}`}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
        </a>
        <a href={`mailto:${SOCIAL.email}`} className={`${link} hidden shrink-0 sm:inline`} aria-label={SOCIAL.email} title={SOCIAL.email}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
            <rect x="1.8" y="3.3" width="12.4" height="9.4" rx="1.6" />
            <path d="M2.3 4.2L8 8.6l5.7-4.4" strokeLinejoin="round" />
          </svg>
        </a>
        <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className={`${link} hidden shrink-0 sm:inline`} aria-label="GitHub" title="GitHub">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
          </svg>
        </a>
        <span className="hidden h-3.5 w-px shrink-0 bg-line sm:block" aria-hidden />
        <Link href="/docs/privacy" className={`${link} hidden sm:inline`}>
          {L('Privacy policy', '隐私政策')}
        </Link>
        <Link href="/docs/terms" className={`${link} hidden sm:inline`}>
          {L('Terms of service', '服务条款')}
        </Link>
        <Link href="/docs" className={`${link} hidden sm:inline`}>
          {L('Technical docs', '技术文档')}
        </Link>
        <span className="hidden h-3.5 w-px shrink-0 bg-line sm:block" aria-hidden />
        <span className="flex shrink-0 items-center gap-3 sm:contents">
        <button onClick={openPicker} className={`${link} flex shrink-0 items-center gap-1.5`} aria-label={L('Language', '语言')}>
          <Icon name="globe" size={14} /> {lang === 'zh' ? '中文' : 'EN'}
        </button>
        <button data-theme-toggle onClick={() => setPanelOpen(!panelOpen)} aria-expanded={panelOpen} className={`${link} flex shrink-0 items-center gap-1.5 ${panelOpen ? 'text-cream' : ''}`}>
          <Icon name="palette" size={14} /> <span className="hidden sm:inline">{L('Theme', '主题')}</span>
        </button>
        </span>
      </div>
    </footer>
  )
}
