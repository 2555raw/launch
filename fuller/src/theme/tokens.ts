// Xenetra's tokens: white surfaces, night-blue text and buttons, electric blue and ice cyan from the cover video.
const C = {
  page: '#FFFFFF', panel: '#F6FAFD', panelHover: '#EEF5FB', tile: '#EDF4FA', chip: '#E1ECF6', menu: '#FFFFFF',
  hover: 'rgba(var(--ink),.05)', active: 'rgba(var(--ink),.09)', border: 'rgba(var(--ink),.1)', borderStrong: 'rgba(var(--ink),.22)',
  text: '#061433', textSoft: 'rgba(var(--ink),.8)', textMuted: 'rgba(var(--ink),.68)', textLabel: 'rgba(var(--ink),.62)',
  button: '#07195A', onButton: '#FFFFFF', accent: '#1F5EFF', up: '#0F7536', red: '#B42A24',
}
// Wide screens draw everything a little smaller.
export const ZOOM = 0.88
export const THEME_CSS = `:root{color-scheme:light;${Object.entries(C).map(([k, v]) => `--c-${k}:${v}`).join(';')};--ink:6,20,51}@media (min-width:900px){html{zoom:${ZOOM}}}`
export const PAGE = C.page

export const t = {
  color: Object.fromEntries(Object.keys(C).map((k) => [k, `var(--c-${k})`])) as Record<keyof typeof C, string>,
  radius: { button: '10px', input: '10px', panel: '14px' },
  motion: { fast: '.15s ease', base: '.3s cubic-bezier(.4,0,.2,1)' },
}
// Ice cyan light bleeding into electric blue and near-black, as in the cover video.
export const DUSK = [
  'radial-gradient(120% 90% at 8% 8%, rgba(190,244,255,.95) 0%, rgba(110,214,245,.75) 22%, transparent 52%)',
  'radial-gradient(70% 55% at 55% 105%, rgba(40,120,255,.85) 0%, transparent 70%)',
  'radial-gradient(90% 120% at 38% 40%, rgba(22,78,214,.85) 0%, transparent 60%)',
  'radial-gradient(60% 70% at 100% 0%, #020716 0%, transparent 70%)',
  'linear-gradient(160deg, #2F8FE8 0%, #123FB0 45%, #061A5C 75%, #02081F 100%)',
].join(', ')
export const gutter = { xs: '20px', sm: '32px', lg: 'max(40px, calc((100vw - 1280px) / 2))' }
export const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace'
export const BRAND = { name: 'Xenetra', zh: '先拓' }
