'use client'
// Appearance settings: presets, style and layout. Everything becomes CSS variables on <html>,
// cached in localStorage so the next load paints with them before React starts.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Bg = 'grid' | 'horizon' | 'waves' | 'aurora' | 'dust' | 'none'
export type Theme = {
  preset: string
  base: string
  accent: string
  accent2: string
  light: boolean
  bg: Bg
  bgColor: 'mono' | 'color'
  corners: 'square' | 'soft' | 'round'
  borders: 'faint' | 'normal' | 'strong'
  panels: 'clear' | 'solid'
  font: 'default' | 'grotesk' | 'mono'
  size: 'small' | 'normal' | 'large'
  strength: number
  sidebar: 'minimal' | 'expanded'
  density: 'comfortable' | 'compact'
  motion: 'on' | 'reduced'
}

export type Preset = { id: string; en: string; zh: string; base: string; accent: string; accent2: string; light?: boolean; bg: Bg; kind: 'basic' | 'aurora'; note: { en: string; zh: string } }
export const PRESETS: Preset[] = [
  { id: 'black', kind: 'basic', en: 'Black', zh: '纯黑', base: '#000000', accent: '#ffffff', accent2: '#ffffff', bg: 'aurora', note: { en: 'True black with silver smoke.', zh: '纯黑，银色烟雾。' } },
  { id: 'white', kind: 'basic', en: 'White', zh: '纯白', base: '#ffffff', accent: '#0a0a0b', accent2: '#0a0a0b', light: true, bg: 'aurora', note: { en: 'Clean white for daylight.', zh: '白天使用的纯白。' } },
  { id: 'graphite', kind: 'basic', en: 'Graphite', zh: '石墨灰', base: '#2e2f33', accent: '#ffffff', accent2: '#ffffff', bg: 'aurora', note: { en: 'A neutral mid grey.', zh: '中性的中灰色。' } },
  { id: 'borealis', kind: 'aurora', en: 'Borealis', zh: '北极光', base: '#030b07', accent: '#4ade80', accent2: '#a7f3d0', bg: 'aurora', note: { en: 'Northern lights: green from oxygen at 100 to 240 km.', zh: '北极光：100 至 240 公里高空氧原子发出的绿光。' } },
  { id: 'australis', kind: 'aurora', en: 'Australis', zh: '南极光', base: '#030812', accent: '#2dd4bf', accent2: '#818cf8', bg: 'aurora', note: { en: 'Southern lights: teal curtains with an indigo crown.', zh: '南极光：青色光幕，顶部泛靛蓝。' } },
  { id: 'carrington', kind: 'aurora', en: 'Carrington', zh: '卡灵顿', base: '#0d0306', accent: '#f43f5e', accent2: '#a855f7', bg: 'aurora', note: { en: 'The great storm of 1859: blood red skies fading into purple.', zh: '1859 年大磁暴：血红色天空渐变为紫色。' } },
  { id: 'steve', kind: 'aurora', en: 'STEVE', zh: 'STEVE 光带', base: '#09060e', accent: '#d8b4fe', accent2: '#86efac', bg: 'aurora', note: { en: 'A mauve ribbon over a green picket fence.', zh: '淡紫色光带，下方是绿色“栅栏”。' } },
  { id: 'sunlit', kind: 'aurora', en: 'Sunlit aurora', zh: '日照极光', base: '#04061a', accent: '#60a5fa', accent2: '#a78bfa', bg: 'aurora', note: { en: 'High tops lit by the sun glow blue and violet from nitrogen.', zh: '被阳光照到的高空部分，氮发出蓝紫色光。' } },
  { id: 'fringe', kind: 'aurora', en: 'Nitrogen fringe', zh: '氮气粉边', base: '#0a050c', accent: '#f472b6', accent2: '#4ade80', bg: 'aurora', note: { en: 'The pink hem under a bright green curtain.', zh: '明亮绿色光幕下沿的粉色边缘。' } },
  { id: 'sar', kind: 'aurora', en: 'SAR arc', zh: '亚极光红弧', base: '#0d0604', accent: '#ef4444', accent2: '#f59e0b', bg: 'aurora', note: { en: 'A stable auroral red arc, deep red edging into amber.', zh: '稳定的亚极光红弧，深红过渡到琥珀色。' } },
  { id: 'dunes', kind: 'aurora', en: 'Dunes', zh: '极光沙丘', base: '#02100e', accent: '#10b981', accent2: '#22d3ee', bg: 'aurora', note: { en: 'Wave-like stripes of emerald and cyan.', zh: '翠绿与青色的波浪状条纹。' } },
]

export const DEFAULT_THEME: Theme = {
  preset: 'black',
  base: '#000000',
  accent: '#ffffff',
  accent2: '#ffffff',
  light: false,
  bg: 'none',
  bgColor: 'mono',
  corners: 'round',
  borders: 'normal',
  panels: 'solid',
  font: 'default',
  size: 'normal',
  strength: 70,
  sidebar: 'expanded',
  density: 'comfortable',
  motion: 'on',
}

const KEY = 'purl.theme.v5'
const CSS_KEY = 'purl.theme.v5.css'

export const isHex = (s: string) => /^#?[0-9a-fA-F]{6}$/.test(s)
const rgb = (hex: string) => {
  const h = hex.replace('#', '')
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
}
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
const ch = (c: number[]) => c.join(' ')

/** The CSS variables and html classes for a theme. */
export function themeVars(t: Theme): { vars: Record<string, string>; classes: string[] } {
  const base = rgb(t.base)
  const acc = rgb(t.accent)
  const white = [255, 255, 255]
  const black = [0, 0, 0]
  const fg = t.light ? [20, 20, 22] : [240, 241, 243]
  const vars: Record<string, string> = {
    '--ink': ch(base),
    '--ink2': ch(t.light ? mix(base, white, 0.55) : mix(base, white, 0.035)),
    '--ink3': ch(t.light ? mix(base, black, 0.035) : mix(base, white, 0.07)),
    '--ink4': ch(t.light ? mix(base, black, 0.07) : mix(base, white, 0.11)),
    '--cream': ch(fg),
    '--mute': ch(mix(fg, base, 0.4)),
    '--dim': ch(mix(fg, base, 0.6)),
    '--hl': ch(t.light ? [20, 20, 22] : white),
    '--acc': ch(acc),
    '--acc-soft': ch(t.light ? mix(acc, black, 0.15) : mix(acc, white, 0.38)),
    '--acc-deep': ch(mix(acc, black, 0.45)),
    '--line': ch(fg),
    '--line-a': String({ faint: 0.045, normal: 0.08, strong: 0.16 }[t.borders] * (t.light ? 1.6 : 1)),
    '--r': { square: '4px', soft: '10px', round: '16px' }[t.corners],
    '--panel-a': t.panels === 'solid' ? '1' : '0.42',
    '--zoom': String({ small: 0.92, normal: 1, large: 1.08 }[t.size] * (t.density === 'compact' ? 0.94 : 1)),
    '--bg-strength': String(Math.max(0, Math.min(100, t.strength)) / 100),
    '--font-sans':
      t.font === 'mono'
        ? '"JetBrains Mono", ui-monospace, monospace'
        : t.font === 'grotesk'
          ? 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif'
          : '"Inter Variable", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
  }
  const classes = [t.light ? 'theme-light' : 'theme-dark', t.motion === 'reduced' ? 'reduce-motion' : '', t.panels === 'clear' ? 'panels-clear' : ''].filter(Boolean)
  return { vars, classes }
}

function apply(t: Theme) {
  const { vars, classes } = themeVars(t)
  const el = document.documentElement
  for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v)
  el.classList.remove('theme-light', 'theme-dark', 'reduce-motion', 'panels-clear')
  el.classList.add(...classes)
  el.style.colorScheme = t.light ? 'light' : 'dark'
  try {
    localStorage.setItem(CSS_KEY, JSON.stringify({ vars, classes, light: t.light }))
  } catch {}
}

/** Runs before hydration (inlined in <head>) so the saved look paints first. */
export const THEME_BOOT = `try{var s=JSON.parse(localStorage.getItem('${CSS_KEY}')||'null');if(s){var e=document.documentElement;for(var k in s.vars)e.style.setProperty(k,s.vars[k]);e.classList.add.apply(e.classList,s.classes);e.style.colorScheme=s.light?'light':'dark'}}catch(_){}`

type Ctx = { theme: Theme; set: (p: Partial<Theme>) => void; usePreset: (id: string) => void; reset: () => void; panelOpen: boolean; setPanelOpen: (o: boolean) => void }
const ThemeCtx = createContext<Ctx | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(DEFAULT_THEME)
  const [panelOpen, setPanelOpen] = useState(false)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null')
      if (saved) setTheme({ ...DEFAULT_THEME, ...saved })
      else apply(DEFAULT_THEME)
    } catch {}
  }, [])
  const set = useCallback((p: Partial<Theme>) => {
    setTheme((prev) => {
      const next = { ...prev, ...p }
      apply(next)
      try {
        localStorage.setItem(KEY, JSON.stringify(next))
      } catch {}
      return next
    })
  }, [])
  useEffect(() => apply(theme), [theme])
  const usePreset = useCallback(
    (id: string) => {
      const p = PRESETS.find((x) => x.id === id)
      if (p) set({ preset: p.id, base: p.base, accent: p.accent, accent2: p.accent2, light: !!p.light, bg: p.bg })
    },
    [set],
  )
  const reset = useCallback(() => {
    try {
      localStorage.removeItem(KEY)
    } catch {}
    setTheme(DEFAULT_THEME)
  }, [])
  const value = useMemo(() => ({ theme, set, usePreset, reset, panelOpen, setPanelOpen }), [theme, set, usePreset, reset, panelOpen])
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>
}

export function useTheme() {
  const c = useContext(ThemeCtx)
  if (!c) throw new Error('ThemeProvider missing')
  return c
}
