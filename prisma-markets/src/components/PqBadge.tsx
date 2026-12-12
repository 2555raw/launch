// A small live indicator: how many of this session's data responses were verified with post-quantum
// signatures. Links to the Quantum security page.
import { Box } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { usePq } from '../lib/pq'
import { pub } from '../lib/base'
import { t } from '../theme/tokens'

export function PqBadge() {
  const pq = usePq()
  const navigate = useNavigate()
  const on = pq.verified > 0
  return (
    <Box
      component="a"
      href={pub('/quantum')}
      onClick={(e: React.MouseEvent) => {
        e.preventDefault()
        navigate('/quantum')
      }}
      title={on ? `${pq.verified} responses verified with ML-DSA-65 in this browser` : 'Post-quantum signatures (ML-DSA-65)'}
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.25, py: 0.5, borderRadius: '999px', border: `1px solid ${t.color.border}`, color: t.color.textMuted, textDecoration: 'none', ...t.type.small, whiteSpace: 'nowrap', '&:hover': { color: t.color.text, borderColor: t.color.borderStrong } }}
    >
      <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', background: on ? '#4ADE80' : t.color.textLabel, boxShadow: on ? '0 0 8px #4ADE80' : 'none' }} />
      {on ? `Post-quantum verified · ${pq.verified}` : 'Post-quantum signed data'}
    </Box>
  )
}
