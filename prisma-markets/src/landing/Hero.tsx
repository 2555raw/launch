import { Avatar, Box, Button, Typography } from '@mui/material'
import { Link, useNavigate } from 'react-router-dom'
import { usePq } from '../lib/pq'
import { fonts, t } from '../theme/tokens'
import { Bt, Lt } from '../theme/styles'
import { Reveal } from '../components/motion'
import { ArrowRightIcon } from '../components/icons'
import { Marquee } from '../components/ui'
import { BlueField } from '../components/BlueField'
import { CHAIN_NAME_LOGOS, ISSUER_INFO, ISSUER_LOGOS, useAssets, type Asset } from '../lib/api'
import { resolveImg } from '../lib/img'
import { pub } from '../lib/base'
import { T, isZh, tr } from '../lib/i18n'
import { actions } from '../store'
import { TokenCa } from './TokenCa'

// What the site is built on and plugs into on BNB Chain: every one of these is used by the site.
const PARTNERS = [
  { name: 'BNB Chain', logo: CHAIN_NAME_LOGOS['BNB Chain'], url: 'https://www.bnbchain.org/zh-CN' },
  { name: 'PancakeSwap', logo: pub('/logos/integrations/pancakeswap.png'), url: 'https://pancakeswap.finance' },
  { name: 'LI.FI', logo: pub('/logos/integrations/lifi.png'), url: 'https://li.fi' },
  { name: 'bStocks', logo: ISSUER_LOGOS.bStocks, url: ISSUER_INFO.bStocks.url },
  { name: 'xStocks', logo: ISSUER_LOGOS.xStocks, url: ISSUER_INFO.xStocks.url },
  { name: 'Ondo', logo: ISSUER_LOGOS.Ondo, url: ISSUER_INFO.Ondo.url },
  { name: 'Tether', logo: ISSUER_LOGOS.Tether, url: 'https://tether.to/en/' },
  { name: 'USDC', logo: pub('/img/tokens/usdc.png'), url: 'https://www.circle.com/usdc' },
  { name: 'MetaMask', logo: pub('/logos/integrations/metamask.png'), url: 'https://metamask.io/zh-CN' },
  { name: 'Trust Wallet', logo: pub('/logos/integrations/trustwallet.png'), url: 'https://trustwallet.com/zh-CN' },
]

export function Partners({ label = tr('Works with', '合作与接入') }: { label?: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 2, md: 4 }, flexDirection: { xs: 'column', md: 'row' } }}>
      <Typography className={isZh() ? 'notranslate' : undefined} translate={isZh() ? 'no' : undefined} sx={{ ...t.type.overline, color: t.color.textLabel, flexShrink: 0 }}>{label}</Typography>
      <Marquee duration={40} sx={{ flex: 1, minWidth: 0, width: '100%' }}>
        {PARTNERS.map((p) => (
          <Box key={p.name} component="a" href={p.url} target="_blank" rel="noopener noreferrer" title={`${p.name} website`} sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, flexShrink: 0, mx: { xs: 1.25, md: 2 }, px: 1.25, py: 0.5, borderRadius: '10px', textDecoration: 'none', color: t.color.textSoft, filter: 'grayscale(1)', opacity: 0.85, transition: 'opacity .25s, filter .25s', '&:hover, &:focus-visible': { opacity: 1, filter: 'none', color: t.color.text, outline: 'none' } }}>
            <Box component="img" src={p.logo} alt="" sx={{ width: 22, height: 22, borderRadius: '6px', objectFit: 'cover', flexShrink: 0 }} />
            <Typography component="span" sx={{ fontSize: { xs: 15, md: 17 }, fontWeight: 600, letterSpacing: '-0.03em', whiteSpace: 'nowrap' }}>{p.name}</Typography>
          </Box>
        ))}
      </Marquee>
    </Box>
  )
}

const usd = (v: number) => (v >= 1000 ? `$${v.toLocaleString('en-US', { maximumFractionDigits: 0 })}` : `$${v.toFixed(2)}`)
const ZH_NAME: Record<string, string> = { BABA: '阿里巴巴', TCENT: '腾讯', XIAO: '小米', PDD: '拼多多', JD: '京东', MEIT: '美团', BIDU: '百度', NIO: '蔚来', XAUT: '黄金', SLV: '白银', USO: '原油', COPX: '铜矿', FXI: '中国大盘 ETF', GLD: '黄金 ETF', LI: '理想汽车', NTES: '网易', TCOM: '携程', BILI: '哔哩哔哩', FUTU: '富途', KWEB: '中概互联 ETF' }
// The board: the assets people come for first, in this order when they are listed.
const BOARD = ['BABA', 'TCENT', 'XIAO', 'PDD', 'XAUT', 'JD', 'USO', 'MEIT']

function Tile({ a }: { a: Asset }) {
  const zh = isZh()
  return (
    <Box component={Link} to={`/assets/${a.ticker}`} sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, p: { xs: 1.75, md: 2.25 }, borderRadius: '14px', textDecoration: 'none', color: '#FFF8F2', background: 'rgba(70,26,10,.38)', border: '1px solid rgba(255,240,228,.12)', backdropFilter: 'blur(10px)', transition: 'transform .25s, background .25s, border-color .25s', '&:hover, &:focus-visible': { transform: 'translateY(-3px)', background: 'rgba(90,30,8,.28)', borderColor: 'rgba(255,240,228,.3)', outline: 'none' } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Avatar src={resolveImg(a.logo)} alt={a.ticker} sx={{ width: { xs: 30, md: 36 }, height: { xs: 30, md: 36 }, background: '#FFF8F2', fontSize: 14 }}>{a.ticker[0]}</Avatar>
        <Typography className="notranslate" translate="no" sx={{ fontFamily: fonts.code, fontSize: 12, color: 'rgba(255,248,242,.6)' }}>{a.ticker}</Typography>
      </Box>
      <Box>
        <Typography className="notranslate" translate="no" noWrap sx={{ fontSize: { xs: 14, md: 15 }, fontWeight: 500, color: 'rgba(255,248,242,.82)' }}>{zh && ZH_NAME[a.ticker] ? ZH_NAME[a.ticker] : a.name}</Typography>
        <Typography className="notranslate" translate="no" sx={{ fontFamily: fonts.serif, fontSize: { xs: 24, md: 30 }, lineHeight: 1.15, letterSpacing: '-0.03em', color: '#FFF8F2' }}>{a.price ? usd(a.price) : '-'}</Typography>
      </Box>
    </Box>
  )
}

// Centred hero: a large serif headline, the lead and actions in one row beneath it, then the live board
// of assets on an orange field.
export function Hero() {
  const navigate = useNavigate()
  const assets = useAssets()
  const pq = usePq()
  const list = assets.data?.assets ?? []
  const board = BOARD.map((k) => list.find((a) => a.ticker === k)).filter((a): a is Asset => Boolean(a))
  const tiles = board.length >= 4 ? board : [...list].sort((a, b) => b.marketCap - a.marketCap).slice(0, 8)
  const counts = assets.data ? tr(`${list.length} assets · ${assets.data.issuers.length} issuers`, `${list.length} 种资产 · ${assets.data.issuers.length} 家发行方`) : ''
  const frame = { boxSizing: 'border-box', width: { xs: '100%', md: t.layout.heroFrame.md, xl: t.layout.heroFrame.xl }, maxWidth: t.layout.heroFrame.max, mx: 'auto', px: { xs: '20px', sm: '40px', md: '28px' } } as const
  return (
    <Box component="section" sx={{ position: 'relative', pt: { xs: 5, md: 8 } }}>
      <Box sx={frame}>
        <Reveal onMount y={10}>
          <Box sx={{ display: 'flex', justifyContent: 'center' }}>
            <Box component="button" type="button" onClick={() => navigate('/quantum')} sx={{ all: 'unset', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.6, borderRadius: '999px', background: t.color.markBg, color: t.color.mark, fontSize: 13, fontWeight: 600, '&:focus-visible': { outline: `2px solid ${t.color.mark}`, outlineOffset: 2 } }}>
              <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', background: pq.verified ? '#16A34A' : t.color.mark }} />
              <T en="BNB Chain · prices signed with NIST post-quantum standards" zh="BNB Chain · 每个价格都经 NIST 后量子标准签名" />
              <ArrowRightIcon size={12} />
            </Box>
          </Box>
        </Reveal>
        <Reveal onMount delay={0.06} y={18}>
          <Typography component="h1" sx={{ fontFamily: fonts.serif, fontWeight: 400, textAlign: 'center', fontSize: { xs: 46, sm: 66, md: 'clamp(64px, 7vw, 120px)' }, lineHeight: 0.98, letterSpacing: '-0.035em', color: t.color.text, mt: { xs: 3, md: 4 }, mx: 'auto', maxWidth: 1180 }}>
            <T en={<>China’s markets,<br />in your own wallet.</>} zh={<>中国市场，<br /><Box component="span" sx={{ whiteSpace: { sm: "nowrap" } }}>握在你自己的</Box><Box component="span" sx={{ whiteSpace: "nowrap" }}>钱包里。</Box></>} />
          </Typography>
        </Reveal>
        <Reveal onMount delay={0.12} y={14}>
          <Typography sx={{ ...t.type.heroLead, color: t.color.textMuted, textAlign: 'center', mt: { xs: 2.5, md: 3.5 }, mx: 'auto', maxWidth: 640, fontSize: { xs: 16, md: 19 } }}>
            <T en="Alibaba, Tencent, Xiaomi, gold and oil as tokens on BNB Chain. Compare every issuer, swap at the best route and keep custody the whole time." zh="阿里巴巴、腾讯、小米、黄金和原油，以代币形式在 BNB Chain 上交易。比较所有发行方，走最优路径兑换，资产始终由你自己保管。" />
          </Typography>
        </Reveal>
        <Reveal onMount delay={0.18} y={10}>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', justifyContent: 'center', mt: { xs: 3.5, md: 4.5 }, '& .MuiButton-root': { md: { height: 50, px: 3, fontSize: 16 } } }}>
            <Button onClick={() => navigate('/assets')} sx={Bt}><T en="See the markets" zh="查看行情" /></Button>
            <Button onClick={() => actions.setWelcomeScreenClosed(true)} sx={Lt}>
              <T en="Start a swap" zh="开始兑换" />
              <Box component="span" className="btn-arrow" sx={{ display: 'grid', placeItems: 'center', width: 18, height: 18, borderRadius: '50%', background: t.color.text, color: t.color.page }}>
                <ArrowRightIcon size={11} strokeWidth={2.5} />
              </Box>
            </Button>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'center' }}><TokenCa /></Box>
        </Reveal>
        <Reveal onMount delay={0.24} y={24}>
          <Box className="force-dark" sx={{ position: 'relative', overflow: 'hidden', isolation: 'isolate', borderRadius: { xs: '18px', md: '26px' }, mt: { xs: 5, md: 7 }, p: { xs: 2, sm: 3, md: 4 } }}>
            <BlueField lineX={['50%']} lineY={[]} />
            <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap', mb: { xs: 2, md: 3 } }}>
              <Typography sx={{ fontFamily: fonts.serif, fontSize: { xs: 22, md: 30 }, color: '#FFF8F2', letterSpacing: '-0.02em' }}><T en="Today on the board" zh="今日行情板" /></Typography>
              <Typography className="notranslate" translate="no" sx={{ fontSize: 13, color: 'rgba(255,248,242,.7)', display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', background: '#4ADE80', boxShadow: '0 0 8px #4ADE80' }} />
                {counts}
              </Typography>
            </Box>
            <Box sx={{ position: 'relative', display: 'grid', gap: { xs: 1.25, md: 2 }, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' } }}>
              {tiles.map((a) => <Tile key={a.ticker} a={a} />)}
              {!tiles.length && Array.from({ length: 8 }, (_, i) => <Box key={i} sx={{ height: { xs: 120, md: 150 }, borderRadius: '14px', background: 'rgba(70,26,10,.3)' }} />)}
            </Box>
            <Box component={Link} to="/assets" sx={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 1, mt: { xs: 2, md: 3 }, color: '#FFF8F2', fontSize: 15, fontWeight: 500, textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}>
              <T en="Every asset and issuer" zh="全部资产与发行方" /> <ArrowRightIcon size={13} />
            </Box>
          </Box>
        </Reveal>
        <Box sx={{ mt: { xs: 5, md: 6 }, pb: 2 }}>
          <Partners />
        </Box>
      </Box>
    </Box>
  )
}
