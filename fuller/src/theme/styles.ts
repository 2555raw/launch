import { t } from './tokens'
const base = { borderRadius: t.radius.button, height: 46, px: 2.5, fontSize: 15, fontWeight: 600, letterSpacing: '-.01em', transition: `filter ${t.motion.fast}, background ${t.motion.fast}`, '&:focus-visible': { outline: `2px solid ${t.color.accent}`, outlineOffset: 2 } }
export const Bt = { ...base, background: t.color.button, color: t.color.onButton, '&:hover': { background: t.color.button, filter: 'brightness(1.1)' }, '&.Mui-disabled': { background: t.color.tile, color: t.color.textLabel } }
export const Lt = { ...base, background: t.color.chip, color: t.color.text, '&:hover': { background: t.color.chip, filter: 'brightness(1.08)' }, '&.Mui-disabled': { color: t.color.textLabel } }
export const Ct = { background: t.color.menu, color: t.color.text, border: `1px solid ${t.color.border}`, borderRadius: '14px', boxShadow: '0 18px 50px rgba(22,15,51,.14)' }
// Viewfinder corners: a small mark at the top-left and bottom-right of a box, in place of a full border.
const tick = { content: '""', position: 'absolute', width: 7, height: 7, borderColor: 'currentColor', borderStyle: 'solid', pointerEvents: 'none' } as const
export const corners = { position: 'relative', '&::before': { ...tick, top: -3, left: -3, borderWidth: '1.5px 0 0 1.5px' }, '&::after': { ...tick, bottom: -3, right: -3, borderWidth: '0 1.5px 1.5px 0' } } as const
