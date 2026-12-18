import { Box, Button, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { BRAND, LEGAL, fonts, t } from '../theme/tokens'
import { Bt, Zg } from '../theme/styles'
import { NAV_GROUPS, type NavItem } from '../navData'
import { useNavSelect } from './Nav'
import { isStandalone, openInstallSheet } from '../lib/pwa'
import { Wordmark } from './Logo'
import { pub } from '../lib/base'
import { XHandle } from './XLink'
import { PqBadge } from './PqBadge'
import { BlueField } from './BlueField'
import { T } from '../lib/i18n'
import { actions } from '../store'

// The footer: an orange closing band with the two main actions, then the link groups beside the brand,
// the risk notice in its own box and a short bottom bar.
const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items).filter((i) => !i.soon)
const pick = (...labels: string[]) => labels.map((l) => ALL_ITEMS.find((i) => i.label === l)).filter((i): i is NavItem => Boolean(i))

const groups: { en: string; zh: string; items: NavItem[] }[] = [
  { en: 'Explore', zh: '浏览', items: pick('All markets', 'Watchlist', 'Issuers', '$TAEL token') },
  { en: 'Grow', zh: '投资', items: pick('Indexes', 'Create an index', 'Vaults', 'Stock pools') },
  { en: 'Trade', zh: '交易', items: pick('Swap', 'Limit orders', 'Auto-invest', 'AI agent') },
  { en: 'Learn', zh: '了解', items: pick('Docs', 'Quantum security', 'Smart contracts', 'FAQ', 'What’s new') },
]

export function Footer() {
  const select = useNavSelect()
  const navigate = useNavigate()
  const frame = { width: { xs: '100%', md: t.layout.heroFrame.md, xl: t.layout.heroFrame.xl }, maxWidth: t.layout.heroFrame.max, mx: 'auto', boxSizing: 'border-box', px: { xs: '20px', sm: '40px', md: '28px' } } as const
  const swap = () => {
    navigate('/')
    actions.setWelcomeScreenClosed(true)
    window.scrollTo({ top: 0 })
  }
  return (
    <Box component="footer" sx={{ mt: { xs: 10, md: 16 }, pb: { xs: 4, md: 5 } }}>
      <Box sx={frame}>
        <Box className="force-dark" sx={{ position: 'relative', overflow: 'hidden', isolation: 'isolate', borderRadius: { xs: '18px', md: '26px' }, p: { xs: 3, md: 5 }, display: 'flex', alignItems: { md: 'flex-end' }, justifyContent: 'space-between', gap: 3, flexDirection: { xs: 'column', md: 'row' } }}>
          <BlueField lineX={['72%']} lineY={[]} />
          <Box sx={{ position: 'relative' }}>
            <Typography sx={{ fontFamily: fonts.serif, fontSize: { xs: 34, md: 52 }, lineHeight: 1.05, letterSpacing: '-0.03em', color: '#FFF8F2', maxWidth: 620 }}>
              <T en="Hold China’s markets yourself." zh="中国市场，自己持有。" />
            </Typography>
            <Typography sx={{ ...t.type.body, color: 'rgba(255,248,242,.75)', mt: 1.5, maxWidth: 460 }}>
              <T en="Tokenized Chinese stocks and commodities on BNB Chain, bought and kept from your own wallet." zh="BNB Chain 上的代币化中国股票与大宗商品，用你自己的钱包买入和保管。" />
            </Typography>
          </Box>
          <Box sx={{ position: 'relative', display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
            <Button onClick={() => navigate('/assets')} sx={{ ...Bt, background: '#FFF8F2', color: '#FC784A', '&:hover': { background: '#FFFFFF' } }}><T en="See the markets" zh="查看行情" /></Button>
            <Button onClick={swap} sx={{ ...Bt, background: 'transparent', color: '#FFF8F2', border: '1px solid rgba(255,248,242,.4)', '&:hover': { background: 'rgba(255,248,242,.1)' } }}><T en="Start a swap" zh="开始兑换" /></Button>
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gap: { xs: 5, md: 4 }, mt: { xs: 6, md: 8 }, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'minmax(0, 1.4fr) repeat(4, minmax(0, 1fr))' } }}>
          <Box sx={{ gridColumn: { xs: '1 / -1', md: 'auto' } }}>
            <Wordmark size={24} />
            <Typography sx={{ ...t.type.small, color: t.color.textMuted, mt: 2, maxWidth: 280 }}>
              <T en="Built on BNB Chain. Your keys, your tokens, your call." zh="构建于 BNB Chain。你的私钥，你的代币，你做主。" />
            </Typography>
            <Box sx={{ mt: 2.5 }}><XHandle /></Box>
          </Box>
          {groups.map((g) => (
            <Box key={g.en} component="nav" aria-label={g.en}>
              <Typography component="h4" sx={{ ...t.type.overline, color: t.color.mark, m: 0 }}><T en={g.en} zh={g.zh} /></Typography>
              <Box sx={{ display: 'grid', gap: '10px', mt: 2, justifyItems: 'start' }}>
                {g.items.map((item) => (
                  <Box key={item.label} component="a" href={item.path} onClick={(e: React.MouseEvent) => { e.preventDefault(); select(item) }} sx={Zg}>
                    {item.label}
                  </Box>
                ))}
              </Box>
            </Box>
          ))}
        </Box>

        <Box sx={{ mt: { xs: 6, md: 8 }, p: { xs: 2.5, md: 3 }, borderRadius: t.radius.card, background: t.color.raised }}>
          <Typography sx={{ ...t.type.overline, color: t.color.textLabel }}><T en="Before you trade" zh="交易前请阅读" /></Typography>
          <Typography sx={{ ...t.type.small, color: t.color.textMuted, mt: 1, lineHeight: 1.7 }}>
            {BRAND.name} is software you use with your own wallet: it never holds funds, never places trades for you and gives no investment advice. The tokens are issued by independent companies and may not be offered where you live. Prices can swing hard and you can lose part or all of what you put in. Nothing here is an offer to buy or sell anything. Read the Terms of Service and the Risk Disclosure first.
          </Typography>
        </Box>

        <Box sx={{ mt: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap', ...t.type.small, color: t.color.textMuted }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <span>© {new Date().getFullYear()} {LEGAL.entity || BRAND.name}</span>
            <PqBadge />
          </Box>
          <Box sx={{ display: 'flex', gap: 2.5, alignItems: 'center', flexWrap: 'wrap' }}>
            {!isStandalone() && (
              <Box component="button" type="button" onClick={openInstallSheet} sx={{ all: 'unset', cursor: 'pointer', display: { xs: 'inline', md: 'none' }, ...Zg, color: t.color.textMuted }}>
                <T en="Add to home screen" zh="添加到主屏幕" />
              </Box>
            )}
            <Box component="a" href={pub('/terms')} target="_blank" rel="noopener noreferrer" sx={{ ...Zg, color: t.color.textMuted }}><T en="Terms" zh="条款" /></Box>
            <Box component="a" href={pub('/privacy')} target="_blank" rel="noopener noreferrer" sx={{ ...Zg, color: t.color.textMuted }}><T en="Privacy" zh="隐私" /></Box>
            <Box component="a" href={pub('/terms#section-11')} target="_blank" rel="noopener noreferrer" sx={{ ...Zg, color: t.color.textMuted }}><T en="Risk" zh="风险" /></Box>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
