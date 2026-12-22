import type { ReactNode } from 'react'
import { Box, Button, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { DUSK, gutter, t } from '../theme/tokens'
import { Bt } from '../theme/styles'
import { heading } from '../components/ui'
import { Mark } from '../components/Logo'
import { T } from '../lib/i18n'
import { PERP_MARKETS } from '../lib/aster'
import { MarketBlock } from './MarketsPage'
import { Story } from '../components/Story'

const btn = { ...Bt, height: 52, px: 3, fontSize: 16 }
const Fact = ({ k, children }: { k: ReactNode; children: ReactNode }) => (
  <Box sx={{ py: 2.25, borderTop: '1px solid rgba(255,255,255,.24)' }}>
    <Typography component="h3" sx={{ fontSize: 17, fontWeight: 600 }}>{k}</Typography>
    <Typography sx={{ mt: 0.5, fontSize: 15, lineHeight: 1.55, color: 'rgba(255,255,255,.86)' }}>{children}</Typography>
  </Box>
)

export default function Home() {
  return (
    <>
      <Story />
      <Box component="section" sx={{ position: 'relative', overflow: 'hidden', color: '#fff', background: DUSK, minHeight: { xs: 560, md: 'min(700px, calc(100dvh - 120px))' }, display: 'flex', alignItems: 'flex-end' }}>
        <Box sx={{ position: 'absolute', color: '#fff', right: { xs: '-28%', md: '4%' }, top: { xs: 36, md: '50%' }, transform: { md: 'translateY(-50%)' }, width: { xs: '78%', md: 'min(40vw, 520px)' }, aspectRatio: '1', opacity: { xs: 0.2, md: 1 } }}><Mark size="100%" /></Box>
        <Box sx={{ position: 'relative', px: gutter, py: { xs: 5, md: 8 }, width: '100%' }}>
          <Typography component="h1" sx={{ ...heading, fontSize: { xs: 48, sm: 64, md: 'min(6.4vw, 92px)' }, lineHeight: 0.98, maxWidth: { xs: 420, md: '52%' } }}><T en="Take a side on China or America." zh="中国还是美国，由你选边。" /></Typography>
          <Typography sx={{ mt: 3, fontSize: { xs: 17, md: 20 }, lineHeight: 1.45, maxWidth: 460, textWrap: 'pretty' }}><T en={`Go long or short on ${PERP_MARKETS.length} companies, or launch your own token. All on BNB Chain.`} zh={`做多或做空 ${PERP_MARKETS.length} 家公司，或发行自己的代币。全部在 BNB Chain 上。`} /></Typography>
          <Box sx={{ mt: 4, display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
            <Button component={Link} to="/markets" sx={{ ...btn, background: '#fff', color: '#07195A', '&:hover': { background: '#E8F7FD' } }}><T en="Open markets" zh="查看市场" /></Button>
            <Button component={Link} to="/launch" sx={{ ...btn, background: 'rgba(2,8,31,.45)', color: '#fff', '&:hover': { background: 'rgba(2,8,31,.62)' } }}><T en="Launch a token" zh="发行代币" /></Button>
          </Box>
        </Box>
      </Box>

      <Box component="section" sx={{ px: gutter, pt: { xs: 7, md: 12 } }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'flex-end', mb: 4 }}>
          <Typography component="h2" sx={{ ...heading, fontSize: { xs: 32, md: 46 } }}><T en="Long or short, side by side" zh="做多做空，两边对照" /></Typography>
          <Box component={Link} to="/markets" sx={{ color: t.color.text, fontWeight: 500 }}><T en={`All ${PERP_MARKETS.length} companies`} zh={`全部 ${PERP_MARKETS.length} 家公司`} /></Box>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'repeat(2,minmax(0,1fr))' }, gap: 2.5 }}><MarketBlock region="cn" limit={7} /><MarketBlock region="us" limit={7} /></Box>
      </Box>

      <Box component="section" sx={{ px: gutter, pt: { xs: 7, md: 12 } }}>
        <Box sx={{ color: '#fff', background: DUSK, borderRadius: '20px', p: { xs: 3, md: 6 }, display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1fr) minmax(0,1fr)' }, gap: { xs: 4, md: 8 } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
            <Typography component="h2" sx={{ ...heading, fontSize: { xs: 36, md: 54 } }}><T en="Launch a token, and prove it’s yours" zh="发行代币，并证明它属于你" /></Typography>
            <Button component={Link} to="/launch" sx={{ ...btn, mt: { xs: 3, md: 'auto' }, background: '#fff', color: '#07195A', '&:hover': { background: '#E8F7FD' } }}><T en="Open the launchpad" zh="打开发行平台" /></Button>
          </Box>
          <Box>
            <Fact k={<T en="Live in one transaction" zh="一笔交易即上线" />}><T en="Your token starts trading on Flap’s bonding curve as soon as BNB Chain confirms it." zh="BNB Chain 确认后，代币立即在 Flap 联合曲线上交易。" /></Fact>
            <Fact k={<T en="No tax, no Xenetra fee" zh="无税，先拓不收费" />}><T en="You pay BNB Chain’s network fee and your own first buy, if you want one." zh="您只需支付 BNB Chain 网络费，以及自选的首次买入。" /></Fact>
            <Fact k={<T en="A post-quantum certificate" zh="抗量子证书" />}><T en="Each launch is signed with ML-DSA-65, so anyone can check which token is the original." zh="每次发行都用 ML-DSA-65 签名，任何人都能验证哪个代币是原版。" /></Fact>
          </Box>
        </Box>
      </Box>
    </>
  )
}
