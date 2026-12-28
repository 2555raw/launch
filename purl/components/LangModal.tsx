'use client'
import { useEffect, useRef, useState } from 'react'
import { useLang } from '@/lib/i18n'
import type { Lang } from '@/lib/format'
import { KeyCap } from './KeyCap'

const OPTIONS: { value: Lang; label: string; sub: string }[] = [
  { value: 'en', label: 'English', sub: 'English' },
  { value: 'zh', label: '简体中文', sub: 'Simplified Chinese' },
]

/** First visit only: pick the interface language. English is preselected. */
export function LangModal() {
  const { chosen, setLang } = useLang()
  const [sel, setSel] = useState<Lang>('en')
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (chosen) return
    const nav = navigator.language?.toLowerCase() ?? ''
    if (nav.startsWith('zh')) setSel('zh')
    setTimeout(() => listRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus(), 50)
  }, [chosen])

  if (chosen) return null
  const zh = sel === 'zh'
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-ink/80 px-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="lang-title">
      <div className="pointer-events-none absolute inset-0 overflow-hidden [perspective:1200px]" aria-hidden>
        <KeyCap size={520} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.16] blur-[3px] [transform:translate(-50%,-50%)_rotateX(38deg)_rotateZ(-14deg)]" />
        <KeyCap size={260} tone="violet" className="absolute bottom-[-40px] left-[6%] opacity-[0.12] blur-[4px] [transform:rotateX(40deg)_rotateZ(18deg)]" />
        <KeyCap size={220} className="absolute right-[4%] top-[6%] opacity-[0.1] blur-[5px] [transform:rotateX(42deg)_rotateZ(-26deg)]" />
      </div>
      <div className="relative w-full max-w-[340px] animate-rise rounded-xl border border-line bg-ink-2 p-5 shadow-[0_30px_80px_-20px_rgba(0,0,0,.9)]">
        <div className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-dim">
          <KeyCap size={18} /> PURL
        </div>
        <h2 id="lang-title" className="mt-2 text-[17px] font-semibold tracking-[-0.02em] text-cream">
          {zh ? '选择界面语言' : 'Choose your language'}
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
              setTimeout(() => listRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus())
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
              onDoubleClick={() => setLang(o.value)}
              className={`flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-[13px] transition-colors ${
                sel === o.value ? 'bg-white/[0.08] text-cream shadow-[inset_2px_0_0_#f6f1ea]' : 'text-mute hover:bg-white/[0.03]'
              }`}
            >
              {o.label}
              <span className="text-[10.5px] text-dim">{o.sub}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 flex justify-end border-t border-line pt-4">
          <button onClick={() => setLang(sel)} className="rounded-md border border-white/15 bg-ink-3 px-4 py-2 text-[12.5px] font-medium text-cream transition-colors hover:bg-ink-4">
            {zh ? '确认' : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  )
}
