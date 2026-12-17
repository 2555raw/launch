// The $RODRA contract address on the landing hero. Shown only once the address is set in
// scripts/rodra-token.mjs, so before the launch nothing appears.
import { useState } from 'react'
import { Box } from '@mui/material'
import { Link } from 'react-router-dom'
import { RODRA_TOKEN_CA } from '../../scripts/rodra-token.mjs'
import { pub } from '../lib/base'
import { T } from '../lib/i18n'
import { t } from '../theme/tokens'

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`

export function TokenCa() {
  const [copied, setCopied] = useState(false)
  const ca = RODRA_TOKEN_CA
  if (!ca) return null
  const copy = () => {
    navigator.clipboard?.writeText(ca)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <Box sx={{ mt: 2.5, display: 'inline-flex', alignItems: 'center', gap: 0.75, p: 0.5, pr: 0.75, borderRadius: '999px', border: `1px solid ${t.color.border}`, background: 'rgba(var(--ink),.03)', fontSize: 13, maxWidth: '100%' }}>
      <Box component={Link} to="/token" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, pl: 0.5, pr: 1.25, py: 0.5, borderRadius: '999px', background: '#1346E7', color: '#fff', fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap' }}>
        <Box component="span" aria-hidden sx={{ width: 18, height: 18, borderRadius: '50%', background: '#0A0A0A', display: 'grid', placeItems: 'center' }}>
          <Box component="img" src={pub('/logos/integrations/flap.svg')} alt="" sx={{ width: 11, height: 11 }} />
        </Box>
        $RODRA
      </Box>
      <Box component="span" sx={{ color: t.color.textMuted, whiteSpace: 'nowrap' }}>CA</Box>
      <Box component="code" className="notranslate" translate="no" title={ca} sx={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 13, color: t.color.text, whiteSpace: 'nowrap' }}>{short(ca)}</Box>
      <Box component="button" type="button" onClick={copy} aria-label="Copy contract address" sx={{ all: 'unset', cursor: 'pointer', px: 1.25, py: 0.5, borderRadius: '999px', fontSize: 12, fontWeight: 600, color: copied ? '#16A34A' : t.color.text, background: 'rgba(var(--ink),.06)', transition: 'background .15s', '&:hover': { background: 'rgba(var(--ink),.1)' }, '&:focus-visible': { outline: `2px solid ${t.color.mark}`, outlineOffset: 2 } }}>
        {copied ? <T en="Copied" zh="已复制" /> : <T en="Copy" zh="复制" />}
      </Box>
    </Box>
  )
}
