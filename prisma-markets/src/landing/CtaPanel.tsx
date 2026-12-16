import { Box } from '@mui/material'
import { t } from '../theme/tokens'
import { Container } from '../components/ui'

// Film grain for the blue panel, drawn once as an SVG turbulence tile.
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`

const line = 'rgba(var(--ink),.16)'

// Closing panel: the grainy blue field with its grid lines and the line from the X header.
export function CtaPanel() {
  return (
    <Container sx={{ py: { xs: 6, md: 10 } }}>
      <Box className="force-dark" sx={{ position: 'relative', overflow: 'hidden', borderRadius: { xs: '16px', md: '20px' }, background: `radial-gradient(70% 90% at 12% 20%, #3B66F0 0%, rgba(59,102,240,0) 60%), radial-gradient(60% 80% at 88% 85%, #0F37C4 0%, rgba(15,55,196,0) 65%), ${t.color.accent}`, height: { xs: 260, md: 420 }, display: 'grid', placeItems: 'center' }}>
        <Box aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          <Box sx={{ position: 'absolute', inset: 0, backgroundImage: GRAIN, opacity: 0.35, mixBlendMode: 'overlay' }} />
          {['19%', '28%', '84%'].map((x) => (
            <Box key={x} sx={{ position: 'absolute', top: 0, bottom: 0, left: x, borderLeft: `1px solid ${line}`, display: { xs: x === '28%' ? 'none' : 'block', md: 'block' } }} />
          ))}
          <Box sx={{ position: 'absolute', left: 0, right: 0, top: '61%', borderTop: `1px solid ${line}` }} />
        </Box>
        <Box component="p" className="notranslate" translate="no" lang="zh-CN" sx={{ position: 'relative', m: 0, px: 2, textAlign: 'center', fontFamily: "'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif", fontWeight: 600, fontSize: { xs: 22, sm: 32, md: 44 }, letterSpacing: '0.42em', pl: 'calc(16px + 0.42em)', color: '#FFFFFF', textShadow: '0 0 18px rgba(255,255,255,.25)' }}>
          链上中国股票市场
        </Box>
      </Box>
    </Container>
  )
}
