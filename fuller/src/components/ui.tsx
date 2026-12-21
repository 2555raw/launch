import type { ReactNode } from 'react'
import { Box, InputBase, Typography, type SxProps, type Theme } from '@mui/material'
import { gutter, t } from '../theme/tokens'
import { SearchIcon } from './icons'

export const Page = ({ children }: { children: ReactNode }) => <Box sx={{ px: gutter, pt: { xs: 4, md: 7 } }}>{children}</Box>
export const heading = { fontSize: { xs: 36, md: 54 }, lineHeight: 1.04, fontWeight: 600, letterSpacing: '-.045em', textWrap: 'balance' } as const
export const PageHero = ({ title, lead }: { title: ReactNode; lead: ReactNode }) => (
  <Box sx={{ mb: { xs: 3, md: 5 }, maxWidth: 760 }}>
    <Typography component="h1" sx={heading}>{title}</Typography>
    <Typography sx={{ mt: 2, fontSize: { xs: 16, md: 18 }, lineHeight: 1.5, color: t.color.textSoft, maxWidth: 600, textWrap: 'pretty' }}>{lead}</Typography>
  </Box>
)
export const Panel = ({ children, sx }: { children: ReactNode; sx?: SxProps<Theme> }) => <Box sx={[{ background: t.color.panel, border: `1px solid ${t.color.border}`, borderRadius: t.radius.panel, minWidth: 0 }, ...(Array.isArray(sx) ? sx : [sx])]}>{children}</Box>
export const Search = ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, height: 46, borderRadius: t.radius.input, background: t.color.tile, color: t.color.textLabel, maxWidth: 420 }}>
    <SearchIcon size={16} />
    <InputBase value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} inputProps={{ 'aria-label': placeholder }} sx={{ flex: 1, fontSize: 15, color: t.color.text }} />
  </Box>
)
export const Pct = ({ v, digits = 2 }: { v?: number | null; digits?: number }) => <Box component="span" sx={{ fontVariantNumeric: 'tabular-nums', color: v == null ? t.color.textMuted : v >= 0 ? t.color.up : t.color.red }}>{v == null ? '-' : `${v >= 0 ? '+' : ''}${v.toFixed(digits)}%`}</Box>
