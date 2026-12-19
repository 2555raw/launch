import { Avatar, Box, Button, Typography } from '@mui/material'
import { Link, useNavigate } from 'react-router-dom'
import { usePq } from '../lib/pq'
import '@fontsource-variable/source-sans-3'
import { SOCIAL, fonts, t } from '../theme/tokens'
import { Reveal } from '../components/motion'
import { ArrowUpRightIcon, XLogoIcon } from '../components/icons'
import { Marquee } from '../components/ui'
import { CHAIN_NAME_LOGOS, ISSUER_INFO, ISSUER_LOGOS, useAssets, type Asset } from '../lib/api'
import { resolveImg } from '../lib/img'
import { pub } from '../lib/base'
import { T, isZh, tr } from '../lib/i18n'
import { actions } from '../store'
import { TokenCa } from './TokenCa'

// What Baoqi is built on and plugs into on BNB Chain: every one of these is used by the site.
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

export function Partners({ label = tr('Built on BNB Chain with:', '构建于 BNB Chain，接入：') }: { label?: string }) {
  return (
    <Box>
      <Typography className={isZh() ? 'notranslate' : undefined} translate={isZh() ? 'no' : undefined} sx={{ ...t.type.body, color: t.color.textSoft, textAlign: 'center' }}>{label}</Typography>
      <Marquee duration={40} sx={{ mt: 2.5 }}>
        {PARTNERS.map((p) => (
          <Box key={p.name} component="a" href={p.url} target="_blank" rel="noopener noreferrer" title={`${p.name} website`} sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25, flexShrink: 0, mx: { xs: 1.25, md: 2 }, px: { xs: 1.25, md: 1.5 }, py: 0.75, borderRadius: '12px', textDecoration: 'none', color: t.color.text, opacity: 0.9, transition: 'opacity .25s, background .25s, transform .25s', '&:hover, &:focus-visible': { opacity: 1, background: t.color.hover, transform: 'translateY(-1px)', outline: 'none' } }}>
            <Box component="img" src={p.logo} alt="" sx={{ width: 26, height: 26, borderRadius: '7px', objectFit: 'cover', flexShrink: 0 }} />
            <Typography component="span" sx={{ fontSize: { xs: 17, md: 20 }, fontWeight: 600, letterSpacing: '-0.03em', whiteSpace: 'nowrap' }}>{p.name}</Typography>
          </Box>
        ))}
      </Marquee>
    </Box>
  )
}

// The hero's own type: a light humanist sans.
const HERO_FONT = '"Source Sans 3 Variable", "Source Sans 3", -apple-system, system-ui, sans-serif'
const usd = (v: number) => (v >= 1000 ? `$${v.toLocaleString('en-US', { maximumFractionDigits: 0 })}` : `$${v.toFixed(2)}`)
const ZH_NAME: Record<string, string> = { BABA: '阿里巴巴', TCENT: '腾讯', XIAO: '小米', PDD: '拼多多', JD: '京东', MEIT: '美团', BIDU: '百度', NIO: '蔚来', XAUT: '黄金', SLV: '白银', USO: '原油', COPX: '铜矿', FXI: '中国大盘 ETF', GLD: '黄金 ETF', LI: '理想汽车', NTES: '网易', TCOM: '携程', BILI: '哔哩哔哩', FUTU: '富途', KWEB: '中概互联 ETF', IAU: '黄金 ETF', BNO: '布伦特原油' }
const EN_NAME: Record<string, string> = { XAUT: 'Gold', USO: 'Crude oil', SLV: 'Silver', BNO: 'Brent crude' }
// The cards on the right: the best-known Chinese stocks and two commodities, in this order when listed.
const CARDS = ['BABA', 'TCENT', 'MEIT', 'PDD', 'BILI', 'FUTU', 'FXI', 'XAUT']
const COMMODITY = new Set(['XAUT', 'USO', 'SLV', 'BNO', 'GLD', 'IAU', 'COPX'])

// The background: soft blue and coral clouds behind frosted glass, drifting slowly, with a fine grain.
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .5 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`
const BLOBS = [
  { c: '#8F5340', x: '4%', y: '8%', s: '58vw', d: 0 },
  { c: '#B98572', x: '38%', y: '-18%', s: '46vw', d: -6 },
  { c: '#6F4031', x: '62%', y: '-10%', s: '42vw', d: -12 },
  { c: '#A26E5D', x: '78%', y: '36%', s: '52vw', d: -3 },
  { c: '#4E2A1D', x: '-12%', y: '48%', s: '44vw', d: -9 },
  { c: '#D2A893', x: '40%', y: '58%', s: '50vw', d: -15 },
  { c: '#844533', x: '58%', y: '28%', s: '30vw', d: -18 },
  // Third tone: the dark brown of the brows and lashes, kept to the edges.
  { c: '#2A1A12', x: '-18%', y: '-26%', s: '40vw', d: -7 },
  { c: '#3A2418', x: '84%', y: '66%', s: '34vw', d: -14 },
]

function Cloud() {
  return (
    <Box aria-hidden sx={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'linear-gradient(120deg, #2F211A 0%, #8F5340 22%, #C08F7A 54%, #643627 86%, #1A140E 100%)', '@keyframes heroDrift': { '0%': { transform: 'translate3d(0,0,0) scale(1)' }, '50%': { transform: 'translate3d(4%, -3%, 0) scale(1.08)' }, '100%': { transform: 'translate3d(0,0,0) scale(1)' } } }}>
      {BLOBS.map((b, i) => (
        <Box key={i} sx={{ position: 'absolute', left: b.x, top: b.y, width: b.s, height: b.s, borderRadius: '50%', background: `radial-gradient(circle at 50% 50%, ${b.c} 0%, ${b.c}cc 30%, transparent 68%)`, filter: 'blur(40px)', animation: `heroDrift ${22 + i * 3}s ease-in-out ${b.d}s infinite`, '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }} />
      ))}
      <Box sx={{ position: 'absolute', inset: 0, backdropFilter: 'blur(28px)', WebkitBackdropFilter: 'blur(28px)', background: 'rgba(255,255,255,.06)' }} />
      <Box sx={{ position: 'absolute', inset: 0, backgroundImage: GRAIN, opacity: 0.22, mixBlendMode: 'overlay' }} />
    </Box>
  )
}

// Hong Kong listing codes for the Chinese stocks that trade there too.
const HK: Record<string, string> = { FXI: 'ETF', BABA: '9988', TCENT: '0700', XIAO: '1810', JD: '9618', MEIT: '3690', BIDU: '9888', NIO: '9866', LI: '2015', BILI: '9626', NTES: '9999', BANKC: '3988' }

function Row({ a, last }: { a: Asset; last: boolean }) {
  const zh = isZh()
  const name = zh ? ZH_NAME[a.ticker] ?? a.name : EN_NAME[a.ticker] ?? a.name
  const sym = a.tokens?.[0]?.symbol ?? a.ticker
  const code = HK[a.ticker] ?? (COMMODITY.has(a.ticker) ? tr('Commodity', '大宗商品') : a.ticker)
  return (
    <Box component={Link} to={`/assets/${a.ticker}`} className="notranslate" translate="no" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1, py: 0.85, mx: -1, borderRadius: '6px', borderBottom: last ? 'none' : '1px solid rgba(0,0,0,.07)', textDecoration: 'none', color: '#111', transition: 'background .2s', '&:hover, &:focus-visible': { background: 'rgba(112,69,45,.06)', outline: 'none' } }}>
      <Avatar variant="rounded" src={resolveImg(a.logo)} alt="" sx={{ width: 22, height: 22, borderRadius: '5px', background: '#F2F2F2', color: '#111', fontSize: 11 }}>{a.ticker[0]}</Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 400, color: '#111', lineHeight: 1.3 }}>{name}</Typography>
        <Typography noWrap sx={{ fontFamily: fonts.code, fontSize: 10, color: 'rgba(0,0,0,.45)', mt: 0.25 }}>{code} · {sym}</Typography>
      </Box>
      <Typography sx={{ fontSize: 12.5, fontWeight: 400, color: '#111', fontVariantNumeric: 'tabular-nums' }}>{a.price ? usd(a.price) : '-'}</Typography>
    </Box>
  )
}

// The white panel on the right of the hero: the best-known Chinese stocks, then gold, oil and silver.
function PickList({ list }: { list: Asset[] }) {
  return (
    <Box sx={{ width: '100%', borderRadius: '8px', background: 'rgba(255,255,255,.97)', boxShadow: '0 18px 50px rgba(45,28,18,.18)', px: 2, pt: 1.75, pb: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1, pb: 1.25, borderBottom: '1px solid rgba(0,0,0,.09)' }}>
        <Typography sx={{ fontSize: 12, fontWeight: 400, color: '#111' }}>{tr('Pick a stock or commodity to start', '选一只股票或商品开始')}</Typography>
      </Box>
      <Box sx={{ px: 1, mx: -1 }}>
        {list.map((a, i) => <Row key={a.ticker} a={a} last={i === list.length - 1} />)}
        {!list.length && Array.from({ length: 8 }, (_, i) => <Box key={i} sx={{ height: 44, my: 0.5, borderRadius: '6px', background: 'rgba(0,0,0,.04)' }} />)}
      </Box>
    </Box>
  )
}

// The band along the bottom of the hero: the networks, apps and issuers Baoqi is built with.
function Built() {
  return (
    <Box sx={{ position: 'relative', borderTop: '1px solid rgba(255,255,255,.35)', background: 'rgba(28,22,18,.26)', backdropFilter: 'blur(6px)', textShadow: '0 1px 8px rgba(0,0,0,.25)', display: 'flex', alignItems: 'center', gap: { xs: 1.5, md: 3 }, py: 1.25, px: { xs: '20px', md: '28px' } }}>
      <Typography className={isZh() ? 'notranslate' : undefined} translate={isZh() ? 'no' : undefined} sx={{ fontSize: 11.5, fontWeight: 300, color: 'rgba(255,255,255,.8)', flexShrink: 0, display: { xs: 'none', sm: 'block' } }}>{tr('Built on BNB Chain with:', '构建于 BNB Chain，接入：')}</Typography>
      <Marquee duration={90} slow={0.04} sx={{ flex: 1, minWidth: 0 }}>
        {PARTNERS.map((p) => (
          <Box key={p.name} component="a" href={p.url} target="_blank" rel="noopener noreferrer" title={`${p.name} website`} sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, flexShrink: 0, mx: { xs: 1.25, md: 1.75 }, px: 1.25, py: 0.6, borderRadius: '10px', textDecoration: 'none', color: '#FFFFFF', transition: 'background .25s', '&:hover, &:focus-visible': { background: 'rgba(255,255,255,.16)', outline: 'none' } }}>
            <Box component="img" src={p.logo} alt="" sx={{ width: 18, height: 18, borderRadius: '5px', objectFit: 'cover', flexShrink: 0 }} />
            <Typography component="span" sx={{ fontSize: { xs: 13.5, md: 14.5 }, fontWeight: 500, letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>{p.name}</Typography>
          </Box>
        ))}
      </Marquee>
    </Box>
  )
}

// Full-bleed hero on a frosted cloud: headline, lead, actions and live numbers on the left; the best-known
// Chinese stocks and two commodities as cards on the right; a price tape along the bottom.
export function Hero() {
  const navigate = useNavigate()
  const assets = useAssets()
  const pq = usePq()
  const list = assets.data?.assets ?? []
  const cards = CARDS.map((k) => list.find((a) => a.ticker === k)).filter((a): a is Asset => Boolean(a))
  const shown = cards.length >= 3 ? cards : [...list].sort((a, b) => b.marketCap - a.marketCap).slice(0, 8)
  const stats = [
    { v: list.length ? `${list.length}` : '-', l: tr('assets listed', '种上线资产') },
    { v: assets.data ? `${assets.data.issuers.length}` : '-', l: tr('issuers compared', '家发行方比价') },
    { v: 'BNB Chain', l: tr('one network', '一条链') },
    { v: pq.verified ? 'ML-DSA-65' : 'ML-DSA-65', l: tr('signed prices', '价格签名') },
  ]
  const frame = { boxSizing: 'border-box', width: { xs: '100%', md: t.layout.heroFrame.md, xl: t.layout.heroFrame.xl }, maxWidth: t.layout.heroFrame.max, mx: 'auto', px: { xs: '20px', sm: '40px', md: '28px' } } as const
  const white = '#FFFFFF'
  return (
    <>
      <Box component="section" className="force-dark" sx={{ fontFamily: HERO_FONT, '& .MuiTypography-root, & .MuiButton-root, & a, & button': { fontFamily: HERO_FONT }, position: 'relative', overflow: 'hidden', isolation: 'isolate', minHeight: { md: `calc(100svh - ${t.layout.navHeight.md}px)` }, display: 'flex', flexDirection: 'column', color: white }}>
        <Cloud />
        {/* A hairline down the left edge of the content */}
        <Box aria-hidden sx={{ position: 'absolute', top: 0, bottom: 0, left: { xs: 12, md: `calc(50% - min(${t.layout.heroFrame.md}, ${t.layout.heroFrame.max}px) / 2 - 1px)`, xl: `calc(50% - min(${t.layout.heroFrame.xl}, ${t.layout.heroFrame.max}px) / 2 - 1px)` }, borderLeft: '1px solid rgba(255,255,255,.4)', display: { xs: 'none', md: 'block' } }} />
        <Box sx={{ ...frame, position: 'relative', flex: 1, display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.25fr) minmax(280px, 0.75fr)' }, alignItems: 'center', columnGap: { md: 8, xl: 12 }, rowGap: 5, py: { xs: 6, md: 8 } }}>
          <Box>
            <Reveal onMount y={10}>
              <Box component="a" href={SOCIAL.x} target="_blank" rel="noopener noreferrer" sx={{ textDecoration: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.25, py: 0.5, borderRadius: '999px', background: 'rgba(30,30,40,.32)', backdropFilter: 'blur(8px)', fontSize: 11.5, color: white, '&:hover': { background: 'rgba(30,30,40,.45)' }, '&:focus-visible': { outline: '2px solid #fff', outlineOffset: 2 } }}>
                <XLogoIcon size={11} />
                <span>{tr('Follow', '关注')}</span>
                <Box component="span" className="notranslate" translate="no" sx={{ fontWeight: 600 }}>{SOCIAL.handle}</Box>
                <span>{tr('for updates', '获取最新动态')}</span>
                <ArrowUpRightIcon size={12} />
              </Box>
              <Box component="button" type="button" onClick={() => navigate('/quantum')} title={tr('Every price is signed with ML-DSA-65 (NIST FIPS 204) and checked in your browser', '每个价格都以 ML-DSA-65（NIST FIPS 204）签名，并在你的浏览器中验证')} sx={{ all: 'unset', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 0.9, ml: 1, mt: { xs: 1, sm: 0 }, px: 1.25, py: 0.4, verticalAlign: 'top', borderRadius: '999px', background: 'rgba(255,255,255,.16)', border: '1px solid rgba(255,255,255,.35)', backdropFilter: 'blur(8px)', fontSize: 11.5, color: white, '&:hover': { background: 'rgba(255,255,255,.26)' }, '&:focus-visible': { outline: '2px solid #fff', outlineOffset: 2 } }}>
                <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', background: pq.verified ? '#4ADE80' : 'rgba(255,255,255,.7)', boxShadow: pq.verified ? '0 0 6px #4ADE80' : 'none' }} />
                <span>{pq.verified ? tr('Post-quantum signed · verified in your browser', '后量子签名 · 已在浏览器中验证') : tr('Post-quantum signed prices', '后量子签名价格')}</span>
                <ArrowUpRightIcon size={12} />
              </Box>
            </Reveal>
            <Reveal onMount delay={0.06} y={18}>
              <Typography component="h1" sx={{ fontFamily: HERO_FONT, fontWeight: 300, fontSize: { xs: 38, sm: 50, md: 'clamp(44px, min(4vw, 7.4svh), 72px)' }, lineHeight: 1.06, letterSpacing: '-0.02em', color: white, mt: 2.5, mb: 0, maxWidth: 680, textShadow: '0 1px 24px rgba(50,30,20,.14)' }}>
                <T en={<>Chinese stocks and commodities, onchain.</>} zh={<>中国股票与大宗商品，<br />上链交易。</>} />
              </Typography>
            </Reveal>
            <Reveal onMount delay={0.12} y={14}>
              <Typography sx={{ fontSize: { xs: 14.5, md: 15 }, fontWeight: 400, lineHeight: 1.6, color: 'rgba(255,255,255,.9)', mt: 2.25, maxWidth: 500 }}>
                <T en="Alibaba, Tencent, PDD and gold as tokens on BNB Chain. Compare every issuer side by side, swap at the best route and keep everything in your own wallet." zh="阿里巴巴、腾讯、拼多多和黄金，以代币形式在 BNB Chain 上交易。并排比较所有发行方，走最优路径兑换，资产始终留在你自己的钱包里。" />
              </Typography>
            </Reveal>
            <Reveal onMount delay={0.18} y={10}>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 3.25 }}>
                <Button onClick={() => navigate('/assets')} sx={{ height: 34, px: 1.75, borderRadius: '6px', background: white, color: '#111', fontSize: 13, fontWeight: 500, textTransform: 'none', gap: 1, '&:hover': { background: 'rgba(255,255,255,.88)' } }}>
                  <T en="Explore assets" zh="浏览资产" /> <ArrowUpRightIcon size={13} />
                </Button>
                <Button onClick={() => actions.setWelcomeScreenClosed(true)} sx={{ height: 34, px: 1.75, borderRadius: '6px', background: 'rgba(255,255,255,.18)', border: '1px solid rgba(255,255,255,.55)', color: white, fontSize: 13, fontWeight: 400, textTransform: 'none', backdropFilter: 'blur(8px)', '&:hover': { background: 'rgba(255,255,255,.28)' } }}>
                  <T en="Swap and bridge" zh="兑换与跨链" />
                </Button>
              </Box>
            </Reveal>
            <Reveal onMount delay={0.24} y={8}>
              <Box className="notranslate" translate="no" sx={{ display: 'flex', flexWrap: 'wrap', columnGap: { xs: 3, md: 3.5 }, rowGap: 2, mt: 2.5 }}>
                {stats.map((s) => (
                  <Box key={s.l}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600, color: white }}>{s.v}</Typography>
                    <Typography sx={{ fontSize: 11, fontWeight: 400, color: 'rgba(255,255,255,.75)', mt: 0 }}>{s.l}</Typography>
                  </Box>
                ))}
              </Box>
            </Reveal>
            <Reveal onMount delay={0.3} y={8}>
              <TokenCa />
            </Reveal>
          </Box>
          <Reveal onMount delay={0.15} y={16} style={{ width: '100%', maxWidth: 340, justifySelf: 'end' }}>
            <PickList list={shown} />
          </Reveal>
        </Box>
        <Built />
      </Box>
    </>
  )
}
