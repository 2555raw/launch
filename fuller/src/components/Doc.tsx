// Building blocks for the text pages (How it works, Docs, Terms, Privacy): a titled section and a bilingual paragraph.
import type { ReactNode } from 'react'
import { Box, Typography } from '@mui/material'
import { t } from '../theme/tokens'
import { T } from '../lib/i18n'

export const Sec = ({ id, title, children }: { id: string; title: ReactNode; children: ReactNode }) => (
  <Box component="section" id={id} sx={{ scrollMarginTop: 80, py: 4, borderTop: `1px solid ${t.color.border}`, display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: '260px minmax(0,680px)' }, gap: { xs: 1.5, md: 4 }, '& p, & li': { fontSize: 16, lineHeight: 1.65, color: t.color.textSoft }, '& p': { m: 0, mb: 1.75 }, '& ul, & ol': { m: 0, mb: 1.75, pl: 2.5 }, '& li': { mb: 0.75 }, '& a': { color: t.color.text } }}>
    <Typography component="h2" sx={{ fontSize: 22, fontWeight: 600, letterSpacing: '-.03em' }}>{title}</Typography><Box>{children}</Box>
  </Box>
)
export const P = ({ en, zh }: { en: ReactNode; zh: ReactNode }) => <p><T en={en} zh={zh} /></p>
export const Li = ({ en, zh }: { en: ReactNode; zh: ReactNode }) => <li><T en={en} zh={zh} /></li>
export const UPDATED = { en: 'December 22, 2026', zh: '2026 年 12 月 22 日' }
