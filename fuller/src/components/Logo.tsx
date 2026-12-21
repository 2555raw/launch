import { Box } from '@mui/material'
import { BRAND, t } from '../theme/tokens'
import { MARK_PATH } from './logoPath'

export const Mark = ({ size = 24 }: { size?: number | string }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="currentColor" aria-hidden style={{ display: 'block', flexShrink: 0 }}><path d={MARK_PATH} /></svg>
)
export const Wordmark = ({ size = 22 }: { size?: number }) => (
  <Box component="span" translate="no" sx={{ display: 'inline-flex', alignItems: 'center', gap: '10px', color: t.color.text, fontSize: size, fontWeight: 600, letterSpacing: '-.035em', lineHeight: 1, whiteSpace: 'nowrap' }}>
    <Mark size={size} />{BRAND.name}<Box component="span" lang="zh-CN" sx={{ display: { xs: 'none', sm: 'inline' }, fontSize: '.78em', fontWeight: 500, letterSpacing: '.02em', color: t.color.textMuted }}>{BRAND.zh}</Box>
  </Box>
)
