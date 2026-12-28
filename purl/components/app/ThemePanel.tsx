'use client'
import { useEffect, useRef, useState } from 'react'
import { useLang } from '@/lib/i18n'
import { DEFAULT_THEME, PRESETS, isHex, useTheme, type Bg, type Theme } from '@/lib/theme'

type Tab = 'presets' | 'style' | 'layout'

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-line bg-ink p-0.5">
      {options.map((o) => (
        <button
          key={o.v}
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={`rounded-md px-2.5 py-1 text-[11.5px] transition-colors ${value === o.v ? 'bg-white/[0.1] font-semibold text-cream' : 'text-mute hover:text-cream'}`}
        >
          {o.l}
        </button>
      ))}
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-[12px] text-cream/85">{label}</span>
      {children}
    </div>
  )
}

function HexInput({ value, onChange, fallback, label }: { value: string; onChange: (v: string) => void; fallback: string; label: string }) {
  const [txt, setTxt] = useState(value.replace('#', '').toUpperCase())
  useEffect(() => setTxt(value.replace('#', '').toUpperCase()), [value])
  return (
    <div className="flex items-center gap-2 rounded-lg border border-line bg-ink px-2 py-1.5">
      <label className="relative h-5 w-5 shrink-0 cursor-pointer overflow-hidden rounded border border-white/20" style={{ background: value }}>
        <input type="color" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
      <input
        aria-label={`${label} hex`}
        value={txt}
        maxLength={7}
        onChange={(e) => {
          const v = e.target.value.replace('#', '')
          setTxt(v.toUpperCase())
          if (isHex(v)) onChange(`#${v.toLowerCase()}`)
        }}
        className="w-[64px] bg-transparent font-mono text-[12px] uppercase text-cream outline-none"
      />
      <button aria-label="Reset" title="Reset" onClick={() => onChange(fallback)} className="text-mute hover:text-cream">
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M3 8a5 5 0 1 0 1.5-3.6M3 2.5v2.5h2.5" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )
}

const BG_LIST: { v: Bg; en: string; zh: string }[] = [
  { v: 'grid', en: 'Grid survey', zh: '网格测绘' },
  { v: 'horizon', en: 'Horizon', zh: '地平线' },
  { v: 'waves', en: 'Sound waves', zh: '声波' },
  { v: 'aurora', en: 'Aurora band', zh: '极光带' },
  { v: 'dust', en: 'Nebula dust', zh: '星云尘埃' },
  { v: 'none', en: 'None', zh: '无' },
]

function BgThumb({ v, accent }: { v: Bg; accent: string }) {
  const s = { stroke: accent, fill: 'none', strokeWidth: 1 }
  return (
    <svg viewBox="0 0 28 18" className="h-[18px] w-[28px] shrink-0 rounded-[3px] bg-ink" aria-hidden>
      {v === 'grid' && [10, 13, 16].map((y) => <line key={y} x1="0" x2="28" y1={y} y2={y} {...s} opacity={0.6} />)}
      {v === 'grid' && [-6, 0, 6].map((d) => <line key={d} x1={14 + d / 3} y1="9" x2={14 + d * 2} y2="18" {...s} opacity={0.5} />)}
      {v === 'horizon' && <path d="M-2 18 Q14 6 30 18" {...s} />}
      {v === 'waves' && <path d="M0 9 Q4 3 8 9 T16 9 T24 9 T32 9" {...s} />}
      {v === 'aurora' && <path d="M0 12 C8 2 18 14 28 4" stroke={accent} strokeWidth="4" opacity=".5" fill="none" />}
      {v === 'dust' && [3, 9, 15, 21, 25].map((x, i) => <rect key={x} x={x} y={(i * 7) % 15 + 1} width="1.4" height="1.4" fill={accent} />)}
    </svg>
  )
}

export function ThemePanel() {
  const { L, lang, setLang } = useLang()
  const { theme, set, usePreset, reset, panelOpen, setPanelOpen } = useTheme()
  const [tab, setTab] = useState<Tab>('presets')
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!panelOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPanelOpen(false)
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement
      if (ref.current && !ref.current.contains(t) && !t.closest('[data-theme-toggle]')) setPanelOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onDown)
    }
  }, [panelOpen, setPanelOpen])

  if (!panelOpen) return null
  const t = theme
  const one = <K extends keyof Theme>(k: K) => (v: Theme[K]) => set({ [k]: v } as Partial<Theme>)
  const tabs: { v: Tab; l: string }[] = [
    { v: 'presets', l: L('Theme presets', '主题预设') },
    { v: 'style', l: L('Style', '样式') },
    { v: 'layout', l: L('Interface layout', '界面布局') },
  ]

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={L('Appearance settings', '外观设置')}
      className="fixed bottom-11 right-3 z-[85] flex max-h-[min(640px,calc(100svh-80px))] w-[min(380px,calc(100vw-24px))] flex-col rounded-xl border border-line bg-ink-2 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.85)]"
    >
      <div className="px-4 pt-4">
        <h2 className="text-[12px] font-bold uppercase tracking-[0.08em]">{L('Appearance settings', '外观设置')}</h2>
        <div role="tablist" className="mt-3 flex gap-4 border-b border-line">
          {tabs.map((x) => (
            <button
              key={x.v}
              role="tab"
              aria-selected={tab === x.v}
              onClick={() => setTab(x.v)}
              className={`-mb-px border-b-2 pb-2 text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors ${tab === x.v ? 'border-cream text-cream' : 'border-transparent text-mute hover:text-cream'}`}
            >
              {x.l}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-3">
        {tab === 'presets' && (
          <>
            <div className="label mb-2 uppercase tracking-[0.08em]">{L('Preset profile', '预设方案')}</div>
            <div className="grid grid-cols-4 gap-2">
              {PRESETS.map((p) => (
                <button key={p.id} onClick={() => usePreset(p.id)} aria-pressed={t.preset === p.id} className="group flex flex-col items-center gap-1.5">
                  <span
                    className={`relative block h-[46px] w-full overflow-hidden rounded-lg border transition-colors ${t.preset === p.id ? 'border-cream' : 'border-line group-hover:border-white/30'}`}
                    style={{ background: p.light ? p.base : `linear-gradient(160deg, ${p.accent}55, ${p.base} 55%)` }}
                  >
                    <span className="absolute inset-x-1.5 bottom-1.5 top-2.5 rounded-[4px] border" style={{ background: p.base, borderColor: p.light ? '#0002' : '#fff1' }}>
                      <span className="absolute left-1.5 top-1.5 h-[3px] w-3 rounded-full" style={{ background: p.accent }} />
                      <span className="absolute left-1.5 top-[11px] h-[2px] w-6 rounded-full" style={{ background: p.light ? '#0003' : '#fff3' }} />
                      <span className="absolute left-1.5 top-[16px] h-[2px] w-4 rounded-full" style={{ background: p.light ? '#0002' : '#fff2' }} />
                    </span>
                  </span>
                  <span className={`text-center text-[10.5px] leading-tight ${t.preset === p.id ? 'text-cream' : 'text-mute'}`}>{L(p.en, p.zh)}</span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-mute">{L('Choose a base preset first, then fine-tune colours and background below.', '先选择一个基础预设，再在下方微调颜色和背景。')}</p>

            <div className="label mb-1 mt-5 uppercase tracking-[0.08em]">{L('Primary accent colour', '主强调色')}</div>
            <Row label={L('Accent colour', '强调色')}>
              <HexInput label={L('Accent colour', '强调色')} value={t.accent} onChange={(v) => set({ accent: v })} fallback={PRESETS.find((p) => p.id === t.preset)?.accent ?? DEFAULT_THEME.accent} />
            </Row>

            <div className="mb-2 mt-4 flex items-center justify-between">
              <span className="label uppercase tracking-[0.08em]">{L('Animated background', '动态背景')}</span>
              <Seg label={L('Background colour', '背景颜色')} value={t.bgColor} onChange={one('bgColor')} options={[{ v: 'mono', l: L('Monochrome', '单色') }, { v: 'color', l: L('Colour', '彩色') }]} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {BG_LIST.map((b) => (
                <button
                  key={b.v}
                  onClick={() => set({ bg: b.v })}
                  aria-pressed={t.bg === b.v}
                  className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[11px] transition-colors ${t.bg === b.v ? 'border-cream text-cream' : 'border-line text-mute hover:text-cream'}`}
                >
                  <BgThumb v={b.v} accent={t.bgColor === 'mono' ? '#bbb' : t.accent} />
                  <span className="leading-tight">{L(b.en, b.zh)}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {tab === 'style' && (
          <div className="divide-y divide-line">
            <Row label={L('Base colour', '基础颜色')}>
              <HexInput label={L('Base colour', '基础颜色')} value={t.base} onChange={(v) => set({ base: v })} fallback={PRESETS.find((p) => p.id === t.preset)?.base ?? DEFAULT_THEME.base} />
            </Row>
            <Row label={L('Corners', '圆角')}>
              <Seg label={L('Corners', '圆角')} value={t.corners} onChange={one('corners')} options={[{ v: 'square', l: L('Square', '直角') }, { v: 'soft', l: L('Soft', '柔和') }, { v: 'round', l: L('Round', '圆润') }]} />
            </Row>
            <Row label={L('Borders', '边框')}>
              <Seg label={L('Borders', '边框')} value={t.borders} onChange={one('borders')} options={[{ v: 'faint', l: L('Faint', '淡') }, { v: 'normal', l: L('Normal', '标准') }, { v: 'strong', l: L('Strong', '强') }]} />
            </Row>
            <Row label={L('Panels', '面板')}>
              <Seg label={L('Panels', '面板')} value={t.panels} onChange={one('panels')} options={[{ v: 'clear', l: L('Clear', '通透') }, { v: 'solid', l: L('Solid', '实色') }]} />
            </Row>
            <Row label={L('Font', '字体')}>
              <Seg label={L('Font', '字体')} value={t.font} onChange={one('font')} options={[{ v: 'default', l: L('Default', '默认') }, { v: 'grotesk', l: 'System' }, { v: 'mono', l: 'Mono' }]} />
            </Row>
            <Row label={L('Content size', '内容大小')}>
              <Seg label={L('Content size', '内容大小')} value={t.size} onChange={one('size')} options={[{ v: 'small', l: L('Small', '小') }, { v: 'normal', l: L('Normal', '标准') }, { v: 'large', l: L('Large', '大') }]} />
            </Row>
            <Row label={L('Background strength', '背景强度')}>
              <input type="range" min={0} max={100} value={t.strength} onChange={(e) => set({ strength: Number(e.target.value) })} aria-label={L('Background strength', '背景强度')} className="w-[150px] accent-[rgb(var(--cream))]" />
            </Row>
            <p className="pt-3 text-[11px] text-mute">{L('Every change saves in this browser right away.', '所有更改都会立即保存在此浏览器中。')}</p>
          </div>
        )}

        {tab === 'layout' && (
          <div className="divide-y divide-line">
            <Row label={L('Interface language', '界面语言')}>
              <Seg label={L('Interface language', '界面语言')} value={lang} onChange={(v) => setLang(v)} options={[{ v: 'en', l: 'English' }, { v: 'zh', l: '简体中文' }]} />
            </Row>
            <Row label={L('Sidebar', '侧边栏')}>
              <Seg label={L('Sidebar', '侧边栏')} value={t.sidebar} onChange={one('sidebar')} options={[{ v: 'minimal', l: L('Minimal icons', '仅图标') }, { v: 'expanded', l: L('Fully expanded', '完全展开') }]} />
            </Row>
            <Row label={L('Information density', '信息密度')}>
              <Seg label={L('Information density', '信息密度')} value={t.density} onChange={one('density')} options={[{ v: 'comfortable', l: L('Comfortable', '舒适') }, { v: 'compact', l: L('Compact', '紧凑') }]} />
            </Row>
            <Row label={L('Motion', '动效')}>
              <Seg label={L('Motion', '动效')} value={t.motion} onChange={one('motion')} options={[{ v: 'on', l: L('On', '开') }, { v: 'reduced', l: L('Reduced', '减少') }]} />
            </Row>
            <div className="pt-4">
              <button onClick={reset} className="w-full rounded-lg border border-line bg-ink py-3 text-[13px] font-semibold text-cream transition-colors hover:bg-white/[0.06]">
                {L('Reset everything', '全部重置')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
