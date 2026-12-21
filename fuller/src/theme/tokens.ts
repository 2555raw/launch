// Fuller's tokens: white surfaces, night-indigo text and buttons, coral and rose accents from the brand image.
const C = {
  page: '#FFFFFF', panel: '#FAF7F7', panelHover: '#F5EFEF', tile: '#F3EDEE', chip: '#EBE3E6', menu: '#FFFFFF',
  hover: 'rgba(var(--ink),.05)', active: 'rgba(var(--ink),.09)', border: 'rgba(var(--ink),.1)', borderStrong: 'rgba(var(--ink),.22)',
  text: '#160F33', textSoft: 'rgba(var(--ink),.8)', textMuted: 'rgba(var(--ink),.68)', textLabel: 'rgba(var(--ink),.62)',
  button: '#1A1240', onButton: '#FFFFFF', accent: '#C0574B', up: '#0F7536', red: '#B42A24',
}
// Wide screens draw everything a little smaller.
export const ZOOM = 0.88
export const THEME_CSS = `:root{color-scheme:light;${Object.entries(C).map(([k, v]) => `--c-${k}:${v}`).join(';')};--ink:22,15,51}@media (min-width:900px){html{zoom:${ZOOM}}}`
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
