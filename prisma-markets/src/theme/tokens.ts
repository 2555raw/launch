// Both palettes, raw. The tokens below point at CSS variables, so every sx style follows the active
// scheme (the class MUI puts on <html>: dark by default, light when picked) without re-rendering.
export const DARK = {
  // The leather brown scheme: warm terracotta page, darker panels, cream type.
  page: '#6E3A28',
  panel: '#5E3122',
  panelHover: '#663627',
  raised: '#623424',
  tile: '#693829',
  hover: 'rgba(var(--ink),.07)',
  active: 'rgba(var(--ink),.11)',
  menu: '#5A2F20',
  chip: '#57301F',
  border: 'rgba(var(--ink),.12)',
  borderPanel: 'rgba(var(--ink),.13)',
  borderStrong: 'rgba(var(--ink),.18)',
  borderButton: 'rgba(var(--ink),.2)',
  borderButtonHover: 'rgba(var(--ink),.45)',
  text: '#F7EFE8',
  textSecondary: 'rgba(var(--ink),.86)',
  textSoft: 'rgba(var(--ink),.76)',
  textMuted: 'rgba(var(--ink),.66)',
  textLabel: 'rgba(var(--ink),.56)',
  textFaint: 'rgba(var(--ink),.34)',
  accent: '#3A1E13',
  accentHover: '#4A2719',
  onAccent: '#F7EFE8',
  button: '#F7EFE8',
  onButton: '#3A1E13',
  cream: '#F7EFE8',
  green: '#E8C4A6',
  mark: '#F7EFE8',
  markBg: '#4A2719',
  green200: '#E0B793',
  green300: '#8A4E36',
  green400: '#5A2F20',
  greenFill: 'rgba(247,239,232,.14)',
  up: '#6EE7A0',
  red: '#FCA5A5',
} as const
export const LIGHT: Record<keyof typeof DARK, string> = {
  page: '#FFFFFF',
  panel: '#F6F7F9',
  panelHover: '#EFF1F4',
  raised: '#F1F3F6',
  tile: '#EAEDF1',
  hover: 'rgba(10,12,20,.05)',
  active: 'rgba(10,12,20,.08)',
  menu: '#FFFFFF',
  chip: '#E9ECF1',
  border: 'rgba(10,12,20,.09)',
  borderPanel: 'rgba(10,12,20,.1)',
  borderStrong: 'rgba(10,12,20,.14)',
  borderButton: 'rgba(10,12,20,.16)',
  borderButtonHover: 'rgba(10,12,20,.4)',
  text: '#0A0B10',
  textSecondary: 'rgba(10,11,16,.82)',
  textSoft: 'rgba(10,11,16,.72)',
  textMuted: 'rgba(10,11,16,.62)',
  textLabel: 'rgba(10,11,16,.52)',
  textFaint: 'rgba(10,11,16,.3)',
  accent: '#70452D',
  accentHover: '#85543A',
  onAccent: '#FFFFFF',
  button: '#0A0B10',
  onButton: '#FFFFFF',
  cream: '#1F140C',
  green: '#70452D',
  mark: '#70452D',
  markBg: '#F1E6DC',
  green200: '#85543A',
  green300: '#C9A68B',
  green400: '#E0C9B7',
  greenFill: 'rgba(112,69,45,.12)',
  up: '#16A34A',
  red: '#DC2626',
}
export const Z_DARK = {
  bg: '#6E3A28',
  surface1: '#5E3122',
  surface2: 'rgba(var(--ink),.07)',
  surface3: '#693829',
  text: '#F7EFE8',
  textSecondary: 'rgba(var(--ink),.76)',
  textMuted: 'rgba(var(--ink),.56)',
  borderSoft: 'rgba(var(--ink),.12)',
  borderPill: 'rgba(var(--ink),.2)',
  accent: '#E8C4A6',
  primaryBg: '#F7EFE8',
  primaryText: '#3A1E13',
  error: '#FCA5A5',
} as const
export const Z_LIGHT: Record<keyof typeof Z_DARK, string> = {
  bg: '#FFFFFF',
  surface1: '#F6F7F9',
  surface2: 'rgba(10,12,20,.05)',
  surface3: '#EAEDF1',
  text: '#0A0B10',
  textSecondary: 'rgba(10,11,16,.72)',
  textMuted: 'rgba(10,11,16,.55)',
  borderSoft: 'rgba(10,12,20,.09)',
  borderPill: 'rgba(10,12,20,.16)',
  accent: '#70452D',
  primaryBg: '#70452D',
  primaryText: '#FFFFFF',
  error: '#DC2626',
}
// --ink is the foreground as an rgb triple, for translucent lines and fills: rgba(var(--ink), .08).
const vars = (c: Record<string, string>, zz: Record<string, string>, ink: string) =>
  [...Object.entries(c).map(([k, v]) => `--c-${k}:${v}`), ...Object.entries(zz).map(([k, v]) => `--z-${k}:${v}`), `--ink:${ink}`].join(';')
// .force-dark keeps a block dark in both schemes: cards drawn over photos and the dark product illustrations.
export const THEME_CSS = `:root.light{color-scheme:light;--page-rgb:255,255,255;${vars(LIGHT, Z_LIGHT, '10,12,20')}}:root,:root.dark,.force-dark{color-scheme:dark;--page-rgb:110,58,40;${vars(DARK, Z_DARK, '247,239,232')}}.force-dark{color:var(--c-text)}:root:not(.light) body{background:radial-gradient(130% 100% at 50% 35%,#764030 0%,#6E3A28 45%,#4E2819 100%) fixed,#6E3A28}:root:not(.light) body::before{content:'';position:fixed;inset:0;pointer-events:none;z-index:-1;opacity:.18;mix-blend-mode:multiply;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}`

// Design tokens for Baoqi: near-black surfaces, LT Remark display type, Geist UI type, and the
// project brown (#B07B57 on dark, #70452D as its deep tone) as the one accent.
export const t = {
  color: {
    page: 'var(--c-page)',
    panel: 'var(--c-panel)',
    panelHover: 'var(--c-panelHover)',
    raised: 'var(--c-raised)',
    tile: 'var(--c-tile)',
    hover: 'var(--c-hover)',
    active: 'var(--c-active)',
    menu: 'var(--c-menu)',
    chip: 'var(--c-chip)',
    border: 'var(--c-border)',
    borderPanel: 'var(--c-borderPanel)',
    borderStrong: 'var(--c-borderStrong)',
    borderButton: 'var(--c-borderButton)',
    borderButtonHover: 'var(--c-borderButtonHover)',
    text: 'var(--c-text)',
    textSecondary: 'var(--c-textSecondary)',
    textSoft: 'var(--c-textSoft)',
    textMuted: 'var(--c-textMuted)',
    textLabel: 'var(--c-textLabel)',
    textFaint: 'var(--c-textFaint)',
    // Primary actions: the deep project blue with white text; hover lifts it a step.
    accent: 'var(--c-accent)',
    accentHover: 'var(--c-accentHover)',
    onAccent: 'var(--c-onAccent)',
    // Filled accents take the hero's sky: blue into warm white into brown.
    accentGrad: 'linear-gradient(115deg, #1E2120 0%, #6E7270 34%, #B4927A 66%, #70452D 100%)',
    button: 'var(--c-button)',
    onButton: 'var(--c-onButton)',
    cream: 'var(--c-cream)',
    green: 'var(--c-green)',
    // The project blue, used for accents, active states and highlights on the dark surfaces.
    mark: 'var(--c-mark)',
    markBg: 'var(--c-markBg)',
    green200: 'var(--c-green200)',
    green300: 'var(--c-green300)',
    green400: 'var(--c-green400)',
    greenFill: 'var(--c-greenFill)',
    // Prices that rose and prices that fell keep their usual green and red.
    up: 'var(--c-up)',
    red: 'var(--c-red)',
  },
  type: {
    display: { fontFamily: '"LT Remark", Georgia, serif', fontSize: { xs: 90, sm: 130, md: 170 }, lineHeight: 0.95, fontWeight: 400, letterSpacing: '-0.015em' },
    h1: { fontFamily: '"LT Remark", Georgia, serif', fontSize: { xs: 44, sm: 54, md: 68 }, lineHeight: 1.1, fontWeight: 400, letterSpacing: '-0.015em' },
    h2: { fontFamily: '"LT Remark", Georgia, serif', fontSize: { xs: 40, sm: 46, md: 52 }, lineHeight: 1.225, fontWeight: 400, letterSpacing: 0 },
    pageTitle: { fontFamily: '"LT Remark", Georgia, serif', fontSize: { xs: 40, sm: 46, md: 52 }, lineHeight: 1.225, fontWeight: 400, letterSpacing: 0 },
    h3: { fontFamily: '"LT Remark", Georgia, serif', fontSize: { xs: 34, sm: 40, md: 46 }, lineHeight: 1.1, fontWeight: 400, letterSpacing: 0 },
    h4: { fontFamily: '"LT Remark", Georgia, serif', fontSize: { xs: 26, md: 28 }, lineHeight: 1.2, fontWeight: 400, letterSpacing: '-0.015em' },
    cardTitle: { fontSize: 22, lineHeight: 1.4, fontWeight: 500, letterSpacing: '-0.04em' },
    heroLead: { fontSize: { xs: 16, md: 18 }, lineHeight: 1.5, fontWeight: 500, letterSpacing: '-0.04em' },
    lead: { fontSize: { xs: 16, md: 18 }, lineHeight: 1.5, fontWeight: 500, letterSpacing: '-0.04em' },
    body: { fontSize: 16, lineHeight: 1.5, fontWeight: 500, letterSpacing: '-0.04em' },
    small: { fontSize: 14, lineHeight: 1.5, fontWeight: 500, letterSpacing: '-0.04em' },
    label: { fontSize: 14, lineHeight: 1.5, fontWeight: 500, letterSpacing: '-0.04em' },
    caption: { fontSize: 12, lineHeight: 1.2, fontWeight: 500, letterSpacing: '-0.04em' },
    overline: { fontSize: 12, lineHeight: 1.2, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' },
    stat: { fontFamily: '"LT Remark", Georgia, serif', fontSize: { xs: 52, md: 70 }, lineHeight: 1, fontWeight: 400, letterSpacing: '-0.05em' },
  },
  radius: { button: '12px', input: '10px', chip: '6px', pill: '8px', panel: '10px', card: '14px' },
  icon: { inline: 14, list: 18, row: 20, tile: 48 },
  motion: { base: '0.3s cubic-bezier(0.4, 0, 0.2, 1)', fast: '0.15s ease', reveal: '0.35s ease' },
  layout: {
    maxWidth: 1150,
    gutter: { xs: '20px', sm: '40px', lg: '64px' },
    sectionTop: { xs: '100px', md: '160px' },
    sectionBottom: '80px',
    navHeight: { xs: 64, md: 60 },
    // The landing hero and its nav use a wider frame than the rest of the site.
    heroFrame: { md: '90vw', xl: '85vw', max: 1800 },
  },
} as const

// Secondary surface palette used by the landing widgets and menus.
export const z = {
  bg: 'var(--z-bg)',
  surface1: 'var(--z-surface1)',
  surface2: 'var(--z-surface2)',
  surface3: 'var(--z-surface3)',
  text: 'var(--z-text)',
  textSecondary: 'var(--z-textSecondary)',
  textMuted: 'var(--z-textMuted)',
  borderSoft: 'var(--z-borderSoft)',
  borderPill: 'var(--z-borderPill)',
  accent: 'var(--z-accent)',
  primaryBg: 'var(--z-primaryBg)',
  primaryText: 'var(--z-primaryText)',
  error: 'var(--z-error)',
} as const

// Translucent white surfaces keyed by alpha in thousandths (nt[35] => rgba(var(--ink),.04)).
export const nt = {
  35: 'rgba(var(--ink),.04)',
  60: 'rgba(var(--ink),.08)',
} as const

export const fonts = {
  sans: 'Geist, -apple-system, system-ui, "Segoe UI", sans-serif',
  serif: '"LT Remark", Georgia, "Times New Roman", serif',
  mono: 'Geist, -apple-system, system-ui, "Segoe UI", sans-serif',
  code: 'ui-monospace, SFMono-Regular, Menlo, monospace',
} as const

export const ease = 'cubic-bezier(.2,.8,.2,1)'

// Padded gutter that centres content at the max width on large screens.
export const gutterPx = {
  xs: t.layout.gutter.xs,
  sm: t.layout.gutter.sm,
  lg: `max(${t.layout.gutter.lg}, calc((100vw - ${t.layout.maxWidth}px) / 2))`,
}

// The product's own name. Change it here and every page, title and card follows.
export const BRAND = {
  name: 'Baoqi',
  wordmark: 'BAOQI',
} as const

// The company's X (Twitter) profile; set VITE_X_URL to the account link.
export const SOCIAL = { x: (import.meta.env.VITE_X_URL as string | undefined) || 'https://x.com/baoqibnb', handle: '@baoqibnb' }

// The company behind the site, as named in the Terms of Service and the Privacy Policy. Fill these in
// before launch; while a value is empty the legal pages use neutral wording in its place.
export const LEGAL = {
  entity: '', // registered company name, e.g. "Baoqi Ltd."
  jurisdiction: '', // governing law and courts, e.g. "England and Wales"
  email: '', // contact for legal and privacy requests, e.g. "legal@rodra.xyz"
  updated: '12 December 2026',
}

