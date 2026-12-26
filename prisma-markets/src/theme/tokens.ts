// Design tokens for Assetria: near-black surfaces, LT Remark display type, Geist UI type, and the
// project blue (#5A8AF5 on dark, #1346E7 as its deep tone) as the one accent.
export const t = {
  color: {
    page: '#060606',
    panel: '#0F0F0F',
    panelHover: '#121212',
    raised: '#121212',
    tile: '#171717',
    hover: 'rgba(255,255,255,.06)',
    active: 'rgba(255,255,255,.1)',
    menu: '#121212',
    chip: '#1E1E1E',
    border: 'rgba(255,255,255,.08)',
    borderPanel: 'rgba(255,255,255,.1)',
    borderStrong: 'rgba(255,255,255,.14)',
    borderButton: 'rgba(255,255,255,.14)',
    borderButtonHover: 'rgba(255,255,255,.35)',
    text: '#FFFFFF',
    textSecondary: 'rgba(255,255,255,.8)',
    textSoft: 'rgba(255,255,255,.7)',
    textMuted: 'rgba(255,255,255,.6)',
    textLabel: 'rgba(255,255,255,.5)',
    textFaint: 'rgba(255,255,255,.3)',
    // Primary actions: the deep project blue with white text; hover lifts it a step.
    accent: '#1346E7',
    accentHover: '#2A5BF0',
    onAccent: '#FFFFFF',
    button: '#FFFFFF',
    onButton: '#000000',
    cream: '#F2F5FF',
    green: '#5A8AF5',
    // The project blue, used for accents, active states and highlights on the dark surfaces.
    mark: '#1346E7',
    markBg: '#0A1A3F',
    green200: '#4A73D1',
    green300: '#2F4F99',
    green400: '#1A2B55',
    greenFill: 'rgba(90,138,245,.2)',
    // Prices that rose and prices that fell keep their usual green and red.
    up: '#4ADE80',
    red: '#F87171',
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
  bg: '#060606',
  surface1: '#0F0F0F',
  surface2: 'rgba(255,255,255,.06)',
  surface3: '#171717',
  text: '#FFFFFF',
  textSecondary: 'rgba(255,255,255,.7)',
  textMuted: 'rgba(255,255,255,.5)',
  borderSoft: 'rgba(255,255,255,.08)',
  borderPill: 'rgba(255,255,255,.14)',
  accent: '#5A8AF5',
  primaryBg: '#1346E7',
  primaryText: '#FFFFFF',
  error: '#F87171',
} as const

// Translucent white surfaces keyed by alpha in thousandths (nt[35] => rgba(255,255,255,.04)).
export const nt = {
  35: 'rgba(255,255,255,.04)',
  60: 'rgba(255,255,255,.08)',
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
  name: 'Assetria',
  wordmark: 'ASSETRIA',
} as const

// The company's X (Twitter) profile; set VITE_X_URL to the account link.
export const SOCIAL = { x: (import.meta.env.VITE_X_URL as string | undefined) || 'https://x.com/TryAssetria' }

// The company behind the site, as named in the Terms of Service and the Privacy Policy. Fill these in
// before launch; while a value is empty the legal pages use neutral wording in its place.
export const LEGAL = {
  entity: '', // registered company name, e.g. "Assetria Ltd."
  jurisdiction: '', // governing law and courts, e.g. "England and Wales"
  email: '', // contact for legal and privacy requests, e.g. "legal@assetria.xyz"
  updated: '12 December 2026',
}

// The Verdex token on Robinhood Chain. Assetria has no token; the Third-party contracts it uses read this
// one to waive their own router fees, so the pages that show those fees need its address.
export const VERDEX_TOKEN_ADDRESS = '0x96f455a90a80dcf0c2df6703ea4ba3bedf286e43'
