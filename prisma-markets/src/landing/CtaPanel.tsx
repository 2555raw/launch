import { Box } from '@mui/material'
import { Container } from '../components/ui'


const line = 'rgba(19,70,231,.16)'

// Closing panel: a white field with blue grid lines and the line from the X header in the brand blue.
export function CtaPanel() {
  return (
    <Container sx={{ py: { xs: 6, md: 10 } }}>
      <Box sx={{ position: 'relative', overflow: 'hidden', borderRadius: { xs: '16px', md: '20px' }, background: '#FFFFFF', border: '1px solid rgba(19,70,231,.22)', height: { xs: 260, md: 420 }, display: 'grid', placeItems: 'center' }}>
        <Box aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                    {['19%', '28%', '84%'].map((x) => (
            <Box key={x} sx={{ position: 'absolute', top: 0, bottom: 0, left: x, borderLeft: `1px solid ${line}`, display: { xs: x === '28%' ? 'none' : 'block', md: 'block' } }} />
          ))}
          <Box sx={{ position: 'absolute', left: 0, right: 0, top: '61%', borderTop: `1px solid ${line}` }} />
        </Box>
        <Box component="p" className="notranslate" translate="no" lang="zh-CN" sx={{ position: 'relative', m: 0, px: 2, textAlign: 'center', fontFamily: "'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif", fontWeight: 600, fontSize: { xs: 22, sm: 32, md: 44 }, letterSpacing: '0.42em', pl: 'calc(16px + 0.42em)', color: '#1346E7' }}>
          链上中国股票市场
        </Box>
      </Box>
    </Container>
  )
}
