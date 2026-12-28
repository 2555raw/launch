'use client'
// Appearance settings: presets, style and layout. Everything becomes CSS variables on <html>,
// cached in localStorage so the next load paints with them before React starts.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Bg = 'grid' | 'horizon' | 'waves' | 'aurora' | 'dust' | 'none'
export type Theme = {
  preset: string
  base: string
  accent: string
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

export type Preset = { id: string; en: string; zh: string; base: string; accent: string; light?: boolean; bg: Bg }
export const PRESETS: Preset[] = [
  { id: 'silver', en: 'Silver', zh: '银色', base: '#0a0a0b', accent: '#c9ccd2', bg: 'dust' },
  { id: 'space', en: 'Deep space dark', zh: '深空暗色', base: '#0a0a0b', accent: '#ffffff', bg: 'aurora' },
  { id: 'daylight', en: 'Warm daylight', zh: '暖日光', base: '#f3f3f4', accent: '#3a3b3f', light: true, bg: 'none' },
  { id: 'twilight', en: 'Twilight purple', zh: '暮光紫', base: '#110d1d', accent: '#8b7cf6', bg: 'horizon' },
  { id: 'nebula', en: 'Deep space nebula', zh: '深空星云', base: '#0d0916', accent: '#b388f6', bg: 'dust' },
  { id: 'matrix', en: 'Matrix green', zh: '矩阵绿', base: '#060d08', accent: '#3ddc84', bg: 'grid' },
  { id: 'crimson', en: 'Crimson', zh: '绯红', base: '#130708', accent: '#ef4444', bg: 'waves' },
  { id: 'stealth', en: 'Stealth blue', zh: '隐蔽蓝', base: '#070e16', accent: '#22d3ee', bg: 'grid' },
  { id: 'amber', en: 'Amber orange', zh: '琥珀橙', base: '#110b05', accent: '#e8862e', bg: 'horizon' },
  { id: 'nordic', en: 'Nordic gray', zh: '北欧灰', base: '#0f1216', accent: '#9fb3c8', bg: 'waves' },
  { id: 'aurora', en: 'Aurora green', zh: '极光绿', base: '#07100e', accent: '#34d399', bg: 'aurora' },
  { id: 'black', en: 'Pure black', zh: '纯黑', base: '#000000', accent: '#ffffff', bg: 'none' },
]

export const DEFAULT_THEME: Theme = {
  preset: 'space',
  base: '#0a0a0b',
  accent: '#ffffff',
  light: false,
  bg: 'aurora',
  bgColor: 'mono',
  corners: 'round',
  borders: 'normal',
  panels: 'clear',
  font: 'default',
  size: 'normal',
  strength: 70,
  sidebar: 'expanded',
  density: 'comfortable',
  motion: 'on',
}

const KEY = 'purl.theme.v2'
const CSS_KEY = 'purl.theme.v2.css'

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
          : '"Inter Tight Variable", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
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
      if (p) set({ preset: p.id, base: p.base, accent: p.accent, light: !!p.light, bg: p.bg })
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
