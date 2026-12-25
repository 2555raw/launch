// Link to the company's X (Twitter) profile, shown as the X glyph. Used in the nav and the footer.
import { Box } from '@mui/material'
import { SOCIAL, t } from '../theme/tokens'

export function XLink({ size = 16 }: { size?: number }) {
  return (
    <Box component="a" href={SOCIAL.x} target="_blank" rel="noopener noreferrer" aria-label="Assetria on X" sx={{ display: 'grid', placeItems: 'center', width: size + 18, height: size + 18, borderRadius: '8px', color: t.color.textMuted, transition: 'color .15s', '&:hover': { color: t.color.text }, '&:focus-visible': { outline: `2px solid ${t.color.mark}`, outlineOffset: 2 } }}>
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
    </Box>
  )
}
