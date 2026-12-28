import { useState } from 'react'
import { Box } from '@mui/material'
import { t } from '../theme/tokens'
import { CheckIcon, CopyIcon } from '../components/icons'
import { TOKEN_CA, TOKEN_TICKER, shortCa } from '../lib/token'

// Contract address box under the hero buttons. Click anywhere on it to copy the full address.
export function TokenCa() {
  const [done, setDone] = useState(false)
  if (!TOKEN_CA) return null
  const copy = () =>
    navigator.clipboard?.writeText(TOKEN_CA).then(() => {
      setDone(true)
      setTimeout(() => setDone(false), 1500)
    })
  return (
    <Box
      component="button"
      type="button"
      onClick={copy}
      aria-label={`Copy the $${TOKEN_TICKER} contract address ${TOKEN_CA}`}
      title={TOKEN_CA}
      sx={{
        all: 'unset', boxSizing: 'border-box', cursor: 'pointer', mt: 2.5, maxWidth: '100%',
        display: 'inline-flex', alignItems: 'center', gap: 2, height: { xs: 48, md: 50 }, pl: 2.5, pr: 1.25,
        borderRadius: t.radius.button, background: 'rgba(255,255,255,.1)', backdropFilter: 'blur(15px)', WebkitBackdropFilter: 'blur(15px)',
        border: '1px solid rgba(90,138,245,.65)', boxShadow: '0 0 0 3px rgba(19,70,231,.12), 0 8px 30px rgba(19,70,231,.18)',
        transition: 'border-color .2s, box-shadow .2s',
        '&:hover': { borderColor: t.color.markText, boxShadow: '0 0 0 3px rgba(19,70,231,.2), 0 8px 30px rgba(19,70,231,.28)' },
        '&:focus-visible': { outline: `2px solid ${t.color.markText}`, outlineOffset: 2 },
      }}
    >
      <Box component="span" sx={{ fontSize: 15, fontWeight: 500, color: t.color.textMuted, flexShrink: 0 }}>CA</Box>
      <Box component="span" sx={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: { xs: 13.5, md: 15 }, color: t.color.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
        {shortCa(TOKEN_CA)}
      </Box>
      <Box component="span" aria-hidden sx={{ display: 'grid', placeItems: 'center', width: 26, height: 26, borderRadius: '50%', background: done ? '#4ADE80' : t.color.text, color: t.color.page, flexShrink: 0, transition: 'background .2s' }}>
        {done ? <CheckIcon size={14} /> : <CopyIcon size={13} />}
      </Box>
      <Box component="span" role="status" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{done ? 'Copied' : ''}</Box>
    </Box>
  )
}
