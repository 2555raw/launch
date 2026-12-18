// Both palettes, raw. The tokens below point at CSS variables, so every sx style follows the active
// scheme (the class MUI puts on <html>: dark by default, light when picked) without re-rendering.
export const DARK = {
  page: '#0B0806',
  panel: '#15100C',
  panelHover: '#19130F',
  raised: '#19130F',
  tile: '#1F1813',
  hover: 'rgba(var(--ink),.06)',
  active: 'rgba(var(--ink),.1)',
  menu: '#19130F',
  chip: '#261E18',
  border: 'rgba(var(--ink),.08)',
  borderPanel: 'rgba(var(--ink),.1)',
  borderStrong: 'rgba(var(--ink),.14)',
  borderButton: 'rgba(var(--ink),.14)',
  borderButtonHover: 'rgba(var(--ink),.35)',
  text: '#FFFFFF',
  textSecondary: 'rgba(var(--ink),.8)',
  textSoft: 'rgba(var(--ink),.7)',
  textMuted: 'rgba(var(--ink),.6)',
  textLabel: 'rgba(var(--ink),.5)',
  textFaint: 'rgba(var(--ink),.3)',
  accent: '#70452D',
  accentHover: '#85543A',
  onAccent: '#FFFFFF',
  button: '#EAD8C6',
  onButton: '#000000',
  cream: '#F7F1EC',
  green: '#B07B57',
  mark: '#70452D',
  markBg: '#1F140C',
  green200: '#85543A',
  green300: '#4F301F',
  green400: '#33200F',
  greenFill: 'rgba(176,123,87,.2)',
  up: '#4ADE80',
  red: '#F87171',
} as const
export const LIGHT: Record<keyof typeof DARK, string> = {
  page: '#FDFAF6',
  panel: '#F6F0EA',
  panelHover: '#EFE6DD',
  raised: '#F3ECE5',
  tile: '#EADFD4',
  hover: 'rgba(40,24,14,.05)',
  active: 'rgba(40,24,14,.08)',
  menu: '#FFFFFF',
  chip: '#EEE4DA',
  border: 'rgba(40,24,14,.09)',
  borderPanel: 'rgba(40,24,14,.1)',
  borderStrong: 'rgba(40,24,14,.14)',
  borderButton: 'rgba(40,24,14,.16)',
  borderButtonHover: 'rgba(40,24,14,.4)',
  text: '#1C130D',
  textSecondary: 'rgba(28,19,13,.82)',
  textSoft: 'rgba(28,19,13,.72)',
  textMuted: 'rgba(28,19,13,.62)',
  textLabel: 'rgba(28,19,13,.52)',
  textFaint: 'rgba(28,19,13,.3)',
  accent: '#70452D',
  accentHover: '#85543A',
  onAccent: '#FFFFFF',
  button: '#70452D',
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
  bg: '#0B0806',
  surface1: '#15100C',
  surface2: 'rgba(var(--ink),.06)',
  surface3: '#1F1813',
  text: '#FFFFFF',
  textSecondary: 'rgba(var(--ink),.7)',
  textMuted: 'rgba(var(--ink),.5)',
  borderSoft: 'rgba(var(--ink),.08)',
  borderPill: 'rgba(var(--ink),.14)',
  accent: '#B07B57',
  primaryBg: '#70452D',
  primaryText: '#FFFFFF',
  error: '#F87171',
} as const
export const Z_LIGHT: Record<keyof typeof Z_DARK, string> = {
  bg: '#FDFAF6',
  surface1: '#F6F0EA',
  surface2: 'rgba(40,24,14,.05)',
  surface3: '#EADFD4',
  text: '#1C130D',
  textSecondary: 'rgba(28,19,13,.72)',
  textMuted: 'rgba(28,19,13,.55)',
  borderSoft: 'rgba(40,24,14,.09)',
  borderPill: 'rgba(40,24,14,.16)',
  accent: '#70452D',
  primaryBg: '#70452D',
  primaryText: '#FFFFFF',
  error: '#DC2626',
}
// --ink is the foreground as an rgb triple, for translucent lines and fills: rgba(var(--ink), .08).
const vars = (c: Record<string, string>, zz: Record<string, string>, ink: string) =>
  [...Object.entries(c).map(([k, v]) => `--c-${k}:${v}`), ...Object.entries(zz).map(([k, v]) => `--z-${k}:${v}`), `--ink:${ink}`].join(';')
// .force-dark keeps a block dark in both schemes: cards drawn over photos and the dark product illustrations.
export const THEME_CSS = `:root.light{color-scheme:light;--page-rgb:253,250,246;${vars(LIGHT, Z_LIGHT, '40,24,14')}}:root,:root.dark,.force-dark{color-scheme:dark;--page-rgb:11,8,6;${vars(DARK, Z_DARK, '255,255,255')}}.force-dark{color:var(--c-text)}`

// Design tokens for Rodra: near-black surfaces, LT Remark display type, Geist UI type, and the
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
    navHeight: { xs: 64, md: 68 },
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
  name: 'Rodra',
  wordmark: 'RODRA',
} as const

// The company's X (Twitter) profile; set VITE_X_URL to the account link.
export const SOCIAL = { x: (import.meta.env.VITE_X_URL as string | undefined) || 'https://x.com/rodrabnb', handle: '@rodrabnb' }

// The company behind the site, as named in the Terms of Service and the Privacy Policy. Fill these in
// before launch; while a value is empty the legal pages use neutral wording in its place.
export const LEGAL = {
  entity: '', // registered company name, e.g. "Rodra Ltd."
  jurisdiction: '', // governing law and courts, e.g. "England and Wales"
  email: '', // contact for legal and privacy requests, e.g. "legal@rodra.xyz"
  updated: '12 December 2026',
}

