// The company's X (Twitter) account as a bordered button with the glyph, the handle and an outbound arrow.
// Used in the nav (glyph only when space is short) and the footer.
import { Box } from '@mui/material'
import { BRAND, SOCIAL, t } from '../theme/tokens'

export const X_PATH = 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z'

export function XHandle({ compact }: { compact?: boolean }) {
  return (
    <Box component="a" href={SOCIAL.x} target="_blank" rel="noopener noreferrer" aria-label={`${BRAND.name} on X, ${SOCIAL.handle}`} className="notranslate" translate="no" sx={{ height: 34, borderRadius: '8px', border: `1px solid ${t.color.border}`, background: t.color.page, display: 'inline-flex', alignItems: 'center', gap: 0.75, px: compact ? 1.1 : 1.25, color: t.color.text, fontSize: 13, fontWeight: 500, textDecoration: 'none', whiteSpace: 'nowrap', transition: 'border-color .15s, color .15s', '&:hover': { borderColor: 'rgba(var(--ink),.28)' }, '&:focus-visible': { outline: `2px solid ${t.color.mark}`, outlineOffset: 2 } }}>
      <svg width={13} height={13} viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d={X_PATH} /></svg>
      {!compact && SOCIAL.handle}
      {!compact && (
        <svg width={11} height={11} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ opacity: 0.6, marginLeft: -1 }}>
          <path d="M3.5 8.5l5-5M4.5 3.5h4v4" />
        </svg>
      )}
    </Box>
  )
}
