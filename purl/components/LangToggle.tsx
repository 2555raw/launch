'use client'
import { useLang } from '@/lib/i18n'

export function LangToggle({ className = '' }: { className?: string }) {
  const { lang, setLang, L } = useLang()
  return (
    <button
      onClick={() => setLang(lang === 'en' ? 'zh' : 'en')}
      className={`inline-flex h-7 items-center rounded-full border border-line px-2.5 text-[11px] font-medium text-mute transition-colors hover:border-white/20 hover:text-cream ${className}`}
      aria-label={L('Switch language to Chinese', '切换语言为英文')}
    >
      {lang === 'en' ? '中文' : 'EN'}
    </button>
  )
}
