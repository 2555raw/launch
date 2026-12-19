import '@fontsource-variable/source-sans-3'
import { Box } from '@mui/material'
import { BRAND, t } from '../theme/tokens'
import { pub } from '../lib/base'
import { MARK_PATH } from './logoPath'

export const MARK_SRC = pub('/brand/prisma-mark.svg')

// The Baoqi mark as an inline icon; it keeps the brand blue unless a colour is passed.
export function MarkIcon({ size = 16, color = t.color.mark }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill={color} aria-hidden style={{ display: 'block', flexShrink: 0 }}>
      <path d={MARK_PATH} fillRule="evenodd" />
    </svg>
  )
}

// The mark in off-white on a near-black rounded tile, as used beside the name.
export function MarkTile({ size = 26 }: { size?: number }) {
  return (
    <Box aria-hidden sx={{ width: size, height: size, borderRadius: `${Math.round(size * 0.24)}px`, background: '#0E0B09', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
      <MarkIcon size={Math.round(size * 0.64)} color="#F6F1EA" />
    </Box>
  )
}

// Mark + wordmark, as shown in the nav and footer.
export function Wordmark({ size = 26, color = t.color.text }: { size?: number; color?: string }) {
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: `${Math.round(size * 0.35)}px`, color }}>
      <MarkIcon size={Math.round(size * 0.92)} color={color} />
      <Box component="span" className="notranslate" translate="no" sx={{ fontFamily: '"Source Sans 3 Variable", "Source Sans 3", -apple-system, system-ui, sans-serif', fontWeight: 600, fontSize: size, lineHeight: 1, letterSpacing: '-0.025em', color, whiteSpace: 'nowrap' }}>
        {BRAND.name}
      </Box>
    </Box>
  )
}
