import { Box, Button, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { t } from '../theme/tokens'
import { Bt } from '../theme/styles'
import { Container } from '../components/ui'
import { MARK_PATH } from '../components/logoPath'
import { useAssets } from '../lib/api'
import { actions } from '../store'

// Film grain for the blue panel, drawn once as an SVG turbulence tile.
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`

const line = 'rgba(255,255,255,.16)'

// Closing call to action: a grainy blue panel with the Prisma mark and two real actions.
export function CtaPanel() {
  const navigate = useNavigate()
  const assets = useAssets()
  const n = assets.data?.assets.length
  return (
    <Container sx={{ py: { xs: 6, md: 10 } }}>
      <Box sx={{ position: 'relative', overflow: 'hidden', borderRadius: { xs: '16px', md: '20px' }, background: `radial-gradient(70% 90% at 12% 20%, #3B66F0 0%, rgba(59,102,240,0) 60%), radial-gradient(60% 80% at 88% 85%, #0F37C4 0%, rgba(15,55,196,0) 65%), ${t.color.accent}`, px: { xs: 3, md: 6 }, py: { xs: 7, md: 11 }, textAlign: 'center' }}>
        <Box aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          <Box sx={{ position: 'absolute', inset: 0, backgroundImage: GRAIN, opacity: 0.35, mixBlendMode: 'overlay' }} />
          {['19%', '28%', '84%'].map((x) => (
            <Box key={x} sx={{ position: 'absolute', top: 0, bottom: 0, left: x, borderLeft: `1px solid ${line}`, display: { xs: x === '28%' ? 'none' : 'block', md: 'block' } }} />
          ))}
          <Box sx={{ position: 'absolute', left: 0, right: 0, top: '61%', borderTop: `1px solid ${line}` }} />
        </Box>
        <Box sx={{ position: 'relative' }}>
          <Box component="svg" viewBox="0 0 100 100" aria-hidden sx={{ width: { xs: 56, md: 68 }, height: { xs: 56, md: 68 }, display: 'block', mx: 'auto', filter: 'drop-shadow(0 6px 18px rgba(0,0,0,.25))' }}>
            <path d={MARK_PATH} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={6} strokeLinejoin="round" />
          </Box>
          <Typography component="h2" sx={{ mt: 3, fontSize: { xs: 28, md: 38 }, lineHeight: 1.15, letterSpacing: '-0.03em', fontWeight: 400, color: '#FFFFFF' }}>
            {n ? `${n} tokenized assets.` : 'Every tokenized asset.'}
            <br />
            Trade them from your own wallet.
          </Typography>
          <Box sx={{ mt: 4, display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button onClick={() => navigate('/assets')} sx={Bt}>Explore Assets</Button>
            <Button onClick={() => { actions.setWelcomeScreenClosed(true) }} sx={{ ...Bt, background: 'rgba(6,6,6,.88)', color: '#FFFFFF', '&:hover': { background: '#060606' } }}>Swap and Bridge</Button>
          </Box>
        </Box>
      </Box>
    </Container>
  )
}
