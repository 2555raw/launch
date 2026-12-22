import { Box } from '@mui/material'
import { BRAND, t } from '../theme/tokens'

// The brand mark: the profile portrait, round.
export const Mark = ({ size = 24 }: { size?: number | string }) => (
  <Box component="img" src="/brand/avatar-128.webp" alt="" aria-hidden width={64} height={64} sx={{ width: size, height: size, borderRadius: '50%', display: 'block', flexShrink: 0, objectFit: 'cover', background: '#02081A' }} />
)
export const Wordmark = ({ size = 22 }: { size?: number }) => (
  <Box component="span" translate="no" sx={{ display: 'inline-flex', alignItems: 'center', gap: '10px', color: t.color.text, fontSize: size, fontWeight: 600, letterSpacing: '-.035em', lineHeight: 1, whiteSpace: 'nowrap' }}>
    <Mark size={size} />{BRAND.name}<Box component="span" lang="zh-CN" sx={{ display: { xs: 'none', sm: 'inline' }, fontSize: '.78em', fontWeight: 500, letterSpacing: '.02em', color: t.color.textMuted }}>{BRAND.zh}</Box>
  </Box>
)
