'use client'
import Link from 'next/link'
import { useChain } from '@/lib/hooks'
import { useLang } from '@/lib/i18n'
import { useTheme } from '@/lib/theme'
import { EXPLORER, explorerBlock } from '@/lib/chain'
import { fmtInt } from '@/lib/format'
import { Icon } from './icons'

export function StatusBar() {
  const { L, lang, openPicker } = useLang()
  const { panelOpen, setPanelOpen } = useTheme()
  const c = useChain()
  const live = !!c.data && !c.isError
  const link = 'whitespace-nowrap text-cream/70 transition-colors hover:text-cream'
  return (
    <footer className="fixed inset-x-0 bottom-0 z-[60] h-9 border-t border-line bg-ink/85 backdrop-blur-md">
      <div className="flex h-full items-center justify-end gap-4 overflow-x-auto px-4 text-[11.5px] [scrollbar-width:none]">
        <a href={c.data ? explorerBlock(c.data.block) : EXPLORER} target="_blank" rel="noopener noreferrer" className="flex shrink-0 items-center gap-1.5 font-semibold" title={c.data ? `${L('Block', '区块')} ${fmtInt(c.data.block)}` : undefined}>
          <span className={`h-1.5 w-1.5 rounded-full ${live ? 'animate-pulseDot bg-yarn-lime' : 'bg-dim'}`} />
          <span className={live ? 'text-yarn-lime' : 'text-mute'}>{live ? L('Live', '在线') : L('Connecting', '连接中')}</span>
          {c.data && <span className="hidden font-mono font-normal text-dim sm:inline">#{fmtInt(c.data.block)}</span>}
        </a>
        <a href={EXPLORER} target="_blank" rel="noopener noreferrer" className={`${link} shrink-0`} aria-label="Robinhood Explorer" title="Robinhood Explorer">
          <Icon name="explorer" size={14} />
        </a>
        <a href="https://www.geckoterminal.com/robinhood/pools" target="_blank" rel="noopener noreferrer" className={`${link} shrink-0`} aria-label="GeckoTerminal" title="GeckoTerminal">
          <Icon name="chart" size={14} />
        </a>
        <span className="h-3.5 w-px shrink-0 bg-line" aria-hidden />
        <Link href="/docs/privacy" className={`${link} hidden sm:inline`}>
          {L('Privacy policy', '隐私政策')}
        </Link>
        <Link href="/docs/terms" className={`${link} hidden sm:inline`}>
          {L('Terms of service', '服务条款')}
        </Link>
        <Link href="/docs" className={link}>
          {L('Technical docs', '技术文档')}
        </Link>
        <span className="h-3.5 w-px shrink-0 bg-line" aria-hidden />
        <button onClick={openPicker} className={`${link} flex shrink-0 items-center gap-1.5`} aria-label={L('Language', '语言')}>
          <Icon name="globe" size={14} /> {lang === 'zh' ? '中文' : 'EN'}
        </button>
        <button data-theme-toggle onClick={() => setPanelOpen(!panelOpen)} aria-expanded={panelOpen} className={`${link} flex shrink-0 items-center gap-1.5 ${panelOpen ? 'text-cream' : ''}`}>
          <Icon name="palette" size={14} /> {L('Theme', '主题')}
        </button>
      </div>
    </footer>
  )
}
