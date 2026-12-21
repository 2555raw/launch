import { t } from './tokens'
const base = { borderRadius: t.radius.button, height: 46, px: 2.5, fontSize: 15, fontWeight: 600, letterSpacing: '-.01em', transition: `filter ${t.motion.fast}, background ${t.motion.fast}`, '&:focus-visible': { outline: `2px solid ${t.color.accent}`, outlineOffset: 2 } }
export const Bt = { ...base, background: t.color.button, color: t.color.onButton, '&:hover': { background: t.color.button, filter: 'brightness(1.1)' }, '&.Mui-disabled': { background: t.color.tile, color: t.color.textLabel } }
export const Lt = { ...base, background: t.color.chip, color: t.color.text, '&:hover': { background: t.color.chip, filter: 'brightness(1.08)' }, '&.Mui-disabled': { color: t.color.textLabel } }
export const Ct = { background: t.color.menu, color: t.color.text, border: `1px solid ${t.color.border}`, borderRadius: '14px', boxShadow: '0 18px 50px rgba(22,15,51,.14)' }
