// The $BAOQI contract address on the landing hero: a small dark chip that copies the address on click.
// Shown only once the address is set in scripts/rodra-token.mjs, so before the launch nothing appears.
import { useState } from 'react'
import { Box } from '@mui/material'
import { RODRA_TOKEN_CA } from '../../scripts/rodra-token.mjs'

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`

const CopyIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="9" y="9" width="12" height="12" rx="2" />
    <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
  </svg>
)
const CheckIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M20 6 9 17l-5-5" />
  </svg>
)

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
    <Box
      component="button"
      type="button"
      onClick={copy}
      title={ca}
      aria-label={copied ? 'Contract address copied' : 'Copy contract address'}
      className="notranslate"
      translate="no"
      sx={{
        all: 'unset',
        boxSizing: 'border-box',
        mt: 2.5,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1,
        height: 32,
        px: 1.5,
        borderRadius: '8px',
        background: '#141414',
        border: '1px solid rgba(255,255,255,.08)',
        cursor: 'pointer',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 12,
        color: 'rgba(255,255,255,.72)',
        transition: 'background .15s, color .15s',
        '&:hover': { background: '#1E1E1E', color: '#fff' },
        '&:focus-visible': { outline: '2px solid #70452D', outlineOffset: 2 },
      }}
    >
      <Box component="span" sx={{ fontWeight: 700, color: '#D29C74', letterSpacing: '.04em' }}>CA</Box>
      <Box component="span">{short(ca)}</Box>
      <Box component="span" sx={{ display: 'inline-flex', color: copied ? '#22C55E' : 'rgba(255,255,255,.5)' }}>{copied ? <CheckIcon /> : <CopyIcon />}</Box>
    </Box>
  )
}
