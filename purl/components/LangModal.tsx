'use client'
import { useEffect, useRef, useState } from 'react'
import { useLang } from '@/lib/i18n'
import type { Lang } from '@/lib/format'

const OPTIONS: { value: Lang; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'zh', label: '简体中文' },
]

/** Language picker: on the first visit to the app, and from the status bar at any time. */
export function LangModal() {
  const { chosen, picker, lang, setLang, closePicker } = useLang()
  const open = !chosen || picker
  const [sel, setSel] = useState<Lang>('en')
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    setSel(chosen ? lang : 'en')
    setTimeout(() => listRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus(), 50)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (chosen ? closePicker() : setLang('en'))
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, chosen, lang, closePicker, setLang])

  if (!open) return null
  const zh = sel === 'zh'
  return (
    <div className="fixed inset-0 z-[95] grid place-items-center bg-ink/60 px-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="lang-title" onClick={(e) => e.target === e.currentTarget && chosen && closePicker()}>
      <div className="w-full max-w-[336px] rounded-xl border border-line bg-ink-2 p-5 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]">
        <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-dim">PURL</div>
        <h2 id="lang-title" className="mt-2 text-[15px] font-semibold tracking-[-0.01em]">
          {zh ? '选择语言' : 'Choose your language'}
        </h2>
        <div
          ref={listRef}
          role="radiogroup"
          aria-labelledby="lang-title"
          className="mt-4 rounded-lg border border-line bg-ink p-1"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              const next = sel === 'en' ? 'zh' : 'en'
              setSel(next)
              setTimeout(() => listRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus(), 0)
            }
            if (e.key === 'Enter') setLang(sel)
          }}
        >
          {OPTIONS.map((o) => (
            <button
              key={o.value}
              role="radio"
              aria-checked={sel === o.value}
              tabIndex={sel === o.value ? 0 : -1}
              onClick={() => setSel(o.value)}
              className={`relative flex w-full items-center rounded-md px-3.5 py-2.5 text-left text-[13px] transition-colors ${sel === o.value ? 'bg-white/[0.08] font-semibold text-cream' : 'text-mute hover:text-cream'}`}
            >
              {sel === o.value && <span className="absolute left-1 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-cream" aria-hidden />}
              {o.label}
            </button>
          ))}
        </div>
        <div className="mt-4 flex justify-end border-t border-line pt-4">
          <button className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-[12.5px] font-semibold text-cream transition-colors hover:bg-white/[0.09]" onClick={() => setLang(sel)}>
            {zh ? '确认' : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  )
}
