import { Box } from '@mui/material'
import { useColorScheme } from '@mui/material/styles'
import { t } from '../theme/tokens'

// Leather brown by default (the dark scheme), white when picked; the choice is kept in localStorage (rodra-theme) by MUI's colour-scheme provider.
export function ThemeToggle({ outlined }: { outlined?: boolean }) {
  const { mode, systemMode, setMode } = useColorScheme()
  const dark = (mode === 'system' ? systemMode : mode) === 'dark'
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode'
  return (
    <Box
      component="button"
      type="button"
      onClick={() => setMode(dark ? 'light' : 'dark')}
      aria-label={label}
      title={label}
      sx={{ border: 0, background: 'none', cursor: 'pointer', color: t.color.textMuted, width: outlined ? 34 : 36, height: outlined ? 34 : 36, flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '8px', transition: 'color .15s, background .15s, border-color .15s', ...(outlined && { border: `1px solid ${t.color.border}`, background: t.color.page, color: t.color.text }), '&:hover': { color: t.color.text, background: t.color.hover, ...(outlined && { borderColor: 'rgba(var(--ink),.28)' }) }, '& svg': { transition: 'transform .35s cubic-bezier(.2,.8,.2,1)' }, '&:hover svg': { transform: 'rotate(20deg)' } }}
    >
      {dark ? (
        <svg width={outlined ? 15 : 18} height={outlined ? 15 : 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
        </svg>
      ) : (
        <svg width={outlined ? 15 : 18} height={outlined ? 15 : 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
          <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z" />
        </svg>
      )}
    </Box>
  )
}
