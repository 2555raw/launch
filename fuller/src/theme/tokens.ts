// Fuller's tokens: a night-indigo base with coral and rose light, taken from the brand image. One dark scheme.
const C = {
  page: '#0D0A24', panel: '#15112F', panelHover: '#1B1638', tile: '#1F1A40', chip: '#2A2350', menu: '#1A1536',
  hover: 'rgba(var(--ink),.06)', active: 'rgba(var(--ink),.12)', border: 'rgba(var(--ink),.09)', borderStrong: 'rgba(var(--ink),.2)',
  text: '#FBF4F2', textSoft: 'rgba(var(--ink),.8)', textMuted: 'rgba(var(--ink),.64)', textLabel: 'rgba(var(--ink),.56)',
  button: '#FBF4F2', onButton: '#140E30', accent: '#E8907F', up: '#5BD68A', red: '#FF7F78',
}
export const THEME_CSS = `:root{color-scheme:dark;${Object.entries(C).map(([k, v]) => `--c-${k}:${v}`).join(';')};--ink:251,244,242}`
export const PAGE = C.page

export const t = {
  color: Object.fromEntries(Object.keys(C).map((k) => [k, `var(--c-${k})`])) as Record<keyof typeof C, string>,
  radius: { button: '10px', input: '10px', panel: '14px' },
  motion: { fast: '.15s ease', base: '.3s cubic-bezier(.4,0,.2,1)' },
}
// Coral and rose arcs over night indigo, as on the brand image.
export const DUSK = [
  'radial-gradient(120% 90% at 8% 8%, rgba(214,160,150,.95) 0%, rgba(184,112,104,.75) 22%, transparent 52%)',
  'radial-gradient(70% 55% at 55% 105%, rgba(178,98,92,.9) 0%, transparent 70%)',
  'radial-gradient(90% 120% at 38% 40%, rgba(135,57,57,.85) 0%, transparent 60%)',
  'radial-gradient(60% 70% at 100% 0%, #120B37 0%, transparent 70%)',
  'linear-gradient(160deg, #6C3341 0%, #3A1A3C 45%, #160D3A 75%, #0F0939 100%)',
].join(', ')
export const gutter = { xs: '20px', sm: '32px', lg: 'max(40px, calc((100vw - 1280px) / 2))' }
export const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace'
export const BRAND = { name: 'Fuller', zh: '富乐' }
