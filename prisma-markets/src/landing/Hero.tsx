import { Box, Button, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { usePq } from '../lib/pq'
import { fonts, t } from '../theme/tokens'
import { Bt, Lt } from '../theme/styles'
import { Reveal } from '../components/motion'
import { ArrowRightIcon } from '../components/icons'
import { Marquee } from '../components/ui'
import { CHAIN_NAME_LOGOS, ISSUER_INFO, ISSUER_LOGOS, useAssets } from '../lib/api'
import { pub } from '../lib/base'
import { ConceptMachine } from './ConceptMachine'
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

// Split hero: headline, lead and actions on the left; the stamping press animation on the right.
export function Hero() {
  const navigate = useNavigate()
  const assets = useAssets()
  const pq = usePq()
  const counts = assets.data ? tr(`${assets.data.assets.length} assets from ${assets.data.issuers.length} issuers`, `${assets.data.assets.length} 种资产，来自 ${assets.data.issuers.length} 家发行方`) : tr('Chinese stocks and commodities', '中国股票与大宗商品')
  return (
    <Box component="section" sx={{ position: 'relative', overflow: 'hidden', minHeight: { md: `calc(100svh - ${t.layout.navHeight.md}px)` }, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', pt: { xs: 5, md: 3 } }}>
      <Box aria-hidden sx={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
        <Box sx={{ position: 'absolute', left: 0, right: 0, top: 24, borderTop: `1px dashed rgba(112,69,45,.35)` }} />
        <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: { xs: 12, md: `calc(50% - min(${t.layout.heroFrame.md}, ${t.layout.heroFrame.max}px) / 2)`, xl: `calc(50% - min(${t.layout.heroFrame.xl}, ${t.layout.heroFrame.max}px) / 2)` }, borderLeft: `1px dashed rgba(112,69,45,.35)` }} />
        <Box sx={{ position: 'absolute', top: 0, bottom: 0, right: { xs: 12, md: `calc(50% - min(${t.layout.heroFrame.md}, ${t.layout.heroFrame.max}px) / 2)`, xl: `calc(50% - min(${t.layout.heroFrame.xl}, ${t.layout.heroFrame.max}px) / 2)` }, borderLeft: `1px dashed rgba(112,69,45,.35)` }} />
      </Box>
      <Box sx={{ position: 'relative', zIndex: 1, boxSizing: 'border-box', width: { xs: '100%', md: t.layout.heroFrame.md, xl: t.layout.heroFrame.xl }, maxWidth: t.layout.heroFrame.max, mx: 'auto', px: { xs: '20px', sm: '40px', md: '28px' }, display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 0.95fr) minmax(0, 1.05fr)' }, alignItems: 'center', columnGap: { md: 6, xl: 10 }, rowGap: 5, flex: 1 }}>
        <Box sx={{ textAlign: { xs: 'center', md: 'left' }, display: 'flex', flexDirection: 'column', alignItems: { xs: 'center', md: 'flex-start' } }}>
          <Reveal onMount y={12}>
            <Box component="button" type="button" onClick={() => navigate('/quantum')} sx={{ all: 'unset', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 1, pl: 0.5, pr: 1.25, py: 0.5, borderRadius: '999px', border: `1px solid ${t.color.border}`, background: 'rgba(var(--ink),.03)', fontSize: { xs: 13, xl: 14 }, color: t.color.textSoft, transition: 'border-color .2s', '&:hover': { borderColor: t.color.borderStrong }, '&:focus-visible': { outline: `2px solid ${t.color.mark}`, outlineOffset: 2 } }}>
              <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1, py: 0.25, borderRadius: '999px', background: t.color.accent, color: t.color.onAccent, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', flexShrink: 0 }}>
                <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', background: pq.verified ? '#4ADE80' : 'rgba(var(--ink),.7)', boxShadow: pq.verified ? '0 0 6px #4ADE80' : 'none' }} />
                <T en="Post-quantum" zh="后量子" />
              </Box>
              <Box component="span" sx={{ color: t.color.text, fontWeight: 500, display: { xs: 'none', sm: 'inline' } }}><T en="Secured with ML-DSA and ML-KEM, NIST’s new standards" zh="采用 NIST 最新标准 ML-DSA 与 ML-KEM 保护" /></Box>
              <Box component="span" sx={{ color: t.color.text, fontWeight: 500, display: { xs: 'inline', sm: 'none' }, whiteSpace: 'nowrap' }}>NIST ML-DSA + ML-KEM</Box>
              <ArrowRightIcon size={12} />
            </Box>
          </Reveal>
          <Reveal onMount delay={0.06} y={20}>
            <Typography component="h1" sx={{ fontFamily: fonts.sans, fontWeight: 400, fontSize: { xs: 44, sm: 60, md: 'clamp(48px, min(4.4vw, 8.4svh), 88px)' }, lineHeight: 1.02, letterSpacing: '-0.05em', color: t.color.text, mt: { xs: 3, md: 3.5 }, mb: 0, maxWidth: { md: 840 } }}>
              <T en="Chinese stocks and commodities for the post‑quantum era." zh="后量子时代的中国股票与大宗商品。" />
            </Typography>
          </Reveal>
          <Reveal onMount delay={0.12} y={16}>
            <Typography sx={{ ...t.type.heroLead, color: t.color.textMuted, mt: { xs: 2.5, md: 3.5 }, maxWidth: { xs: 520, md: 600, xl: 660 }, fontSize: { xs: 16, md: 18, xl: 20 } }}><T en="The onchain market for Chinese stocks and commodities, on BNB Chain and from your own wallet. Every price signed with NIST’s post-quantum standards." zh="BNB Chain 上的链上中国股票与大宗商品市场，用你自己的钱包直接交易。每一个价格都经过 NIST 后量子标准签名。" /></Typography>
          </Reveal>
          <Reveal onMount delay={0.18} y={12}>
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', justifyContent: { xs: 'center', md: 'flex-start' }, mt: { xs: 4, md: 'min(40px, 4svh)' }, '& .MuiButton-root': { md: { height: 50, px: 3, fontSize: 16 } } }}>
              <Button onClick={() => navigate('/assets')} sx={Bt}>
                <T en="Explore Assets" zh="浏览资产" />
              </Button>
              <Button onClick={() => actions.setWelcomeScreenClosed(true)} sx={Lt}>
                <T en="Swap and Bridge" zh="兑换与跨链" />
                <Box component="span" className="btn-arrow" sx={{ display: 'grid', placeItems: 'center', width: 18, height: 18, borderRadius: '50%', background: t.color.text, color: t.color.page }}>
                  <ArrowRightIcon size={11} strokeWidth={2.5} />
                </Box>
              </Button>
            </Box>
          </Reveal>
          <Reveal onMount delay={0.24} y={8}>
            <Typography sx={{ mt: 2.5, fontSize: 13, color: t.color.textMuted, display: 'flex', alignItems: 'center', justifyContent: { xs: 'center', md: 'flex-start' }, textAlign: { xs: 'center', md: 'left' }, gap: 1 }}>
              <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', background: pq.verified ? '#4ADE80' : t.color.textLabel, flexShrink: 0 }} />
              {pq.verified ? (isZh() ? <span className="notranslate" translate="no">{counts} · {pq.verified} 个数据源已在你的浏览器中完成后量子验证</span> : `${counts} · ${pq.verified} data feed${pq.verified === 1 ? "" : "s"} verified post-quantum in your browser`) : isZh() ? <span className="notranslate" translate="no">{counts}</span> : counts}
            </Typography>
          </Reveal>
          <Reveal onMount delay={0.3} y={8}>
            <TokenCa />
          </Reveal>
        </Box>
        <Reveal onMount delay={0.2} y={20}>
          <ConceptMachine />
        </Reveal>
      </Box>
      <Box sx={{ position: 'relative', zIndex: 1, mt: { xs: 6, md: 2 }, pb: { xs: 3, md: 2 }, maxWidth: t.layout.heroFrame.max, mx: 'auto', width: { xs: '100%', md: t.layout.heroFrame.md, xl: t.layout.heroFrame.xl } }}>
        <Reveal onMount delay={0.3} y={10}>
          <Partners />
        </Reveal>
      </Box>
    </Box>
  )
}
