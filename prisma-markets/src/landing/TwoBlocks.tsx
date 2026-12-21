// Right under the hero: the two things to do here, side by side. Launch a token, or go long or short on a company.
import { Avatar, Box, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { t } from '../theme/tokens'
import { Container } from '../components/ui'
import { ArrowRightIcon } from '../components/icons'
import { Pct } from '../pages/common'
import { T } from '../lib/i18n'
import { marketOf, usePerpStats } from '../lib/aster'
import { price } from '../lib/perpFormat'

const card = { display: 'flex', flexDirection: 'column', minHeight: { md: 420 }, p: { xs: 3, md: 4 }, borderRadius: '20px', textDecoration: 'none', overflow: 'hidden', transition: `transform ${t.motion.base}`, '&:hover, &:focus-visible': { transform: 'translateY(-4px)' }, '&:focus-visible': { outline: `2px solid ${t.color.green}` } } as const
const title = { fontFamily: '"LT Remark", Georgia, serif', fontSize: { xs: 32, md: 40 }, lineHeight: 1.1, letterSpacing: '-0.015em' } as const
const go = { mt: 'auto', pt: 3, display: 'inline-flex', alignItems: 'center', gap: 1, fontSize: 16, fontWeight: 600 } as const

export function TwoBlocks() {
  const { data } = usePerpStats()
  return (
    <Container sx={{ py: { xs: 6, md: 10 } }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'repeat(2, minmax(0,1fr))' }, gap: 2.5 }}>
        <Box component={Link} to="/launch" className="force-dark" sx={{ ...card, color: '#fff', background: 'linear-gradient(150deg, #844533 0%, #4F2A1C 55%, #1E140F 100%)' }}>
          <Typography component="h2" sx={title}><T en="Launch a token" zh="发行代币" /></Typography>
          <Typography sx={{ mt: 2, fontSize: 17, color: 'rgba(255,255,255,.86)', maxWidth: 420 }}><T en="Create it on Flap in one transaction, with a post-quantum signed certificate that proves the original." zh="一笔交易即可在 Flap 创建，并附带证明原版的抗量子签名证书。" /></Typography>
          <Box sx={go}><T en="Open the launchpad" zh="打开发行平台" /><ArrowRightIcon size={18} /></Box>
        </Box>
        <Box component={Link} to="/perps" sx={{ ...card, color: t.color.text, background: t.color.panel }}>
          <Typography component="h2" sx={title}><T en="Go long or short" zh="做多或做空" /></Typography>
          <Typography sx={{ mt: 2, fontSize: 17, color: t.color.textSoft, maxWidth: 420 }}><T en="Chinese and US companies, with USDT from BNB Chain." zh="中美公司，使用 BNB Chain 上的 USDT。" /></Typography>
          <Box sx={{ mt: 3, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 4 }}>
            {[['BABA', 'TENCENT', 'XIAOMI'], ['TSLA', 'NVDA', 'AAPL']].map((col) => (
              <Box key={col[0]}>{col.map((x) => { const m = marketOf(x)!, s = data?.[m.symbol]; return (
                <Box key={x} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 1, fontSize: 14, fontVariantNumeric: 'tabular-nums' }}>
                  <Avatar src={m.logo} alt="" sx={{ width: 26, height: 26, background: '#fff' }} /><Box component="span" sx={{ flex: 1, fontWeight: 500 }}><T en={m.name} zh={m.zh} /></Box><span>{s ? price(s.mark) : '-'}</span><Pct v={s?.change} digits={1} />
                </Box>) })}</Box>
            ))}
          </Box>
          <Box sx={go}><T en="See all markets" zh="查看全部市场" /><ArrowRightIcon size={18} /></Box>
        </Box>
      </Box>
    </Container>
  )
}
