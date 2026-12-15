import { Box, Typography } from '@mui/material'
import { BRAND, LEGAL, t } from '../theme/tokens'
import { Zg } from '../theme/styles'
import { NAV_GROUPS, type NavItem } from '../navData'
import { useNavSelect } from './Nav'
import { isStandalone, openInstallSheet } from '../lib/pwa'
import { Wordmark } from './Logo'
import { pub } from '../lib/base'
import { XLink } from './XLink'
import { PqBadge } from './PqBadge'

// A curated footer: the main destinations only. The full map lives in the nav menus.
const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items).filter((i) => !i.soon)
const pick = (...labels: string[]) => labels.map((l) => ALL_ITEMS.find((i) => i.label === l)).filter((i): i is NavItem => Boolean(i))

const columns: { title: string; items: NavItem[] }[] = [
  { title: 'Markets', items: pick('All assets', 'Watchlist', 'Private Markets', 'Issuers') },
  { title: 'Invest', items: pick('Index', 'Vaults', 'Strategies', 'Stock Pools') },
  { title: 'Trade', items: pick('Swap and Bridge', 'Auto-Invest', 'Orders', 'Stock Lend') },
  { title: 'Resources', items: pick('Quantum security', 'Smart contracts', 'What’s new', 'Overview', 'Fees', 'Safety', 'FAQ') },
]

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box component="nav" aria-label={title}>
      <Typography component="h4" sx={{ ...t.type.body, color: t.color.text, m: 0 }}>
        {title}
      </Typography>
      <Box sx={{ display: 'grid', gap: '10px', mt: 2.5, justifyItems: 'start' }}>{children}</Box>
    </Box>
  )
}

const legal = [
  { label: 'Terms of Service', href: pub('/terms') },
  { label: 'Privacy Policy', href: pub('/privacy') },
  { label: 'Risk Disclosure', href: pub('/terms#section-11') },
]

// The footer spans the same wide frame as the landing hero: brand block, link columns, a legal column,
// then the risk notice and the bottom bar.
export function Footer() {
  const select = useNavSelect()
  const frame = { width: { xs: '100%', md: t.layout.heroFrame.md, xl: t.layout.heroFrame.xl }, maxWidth: t.layout.heroFrame.max, mx: 'auto', boxSizing: 'border-box', px: { xs: '20px', sm: '40px', md: '28px' } } as const
  return (
    <Box component="footer" sx={{ mt: { xs: 12, md: 20 }, borderTop: `1px solid ${t.color.border}`, pt: { xs: 6, md: 9 }, pb: { xs: 4, md: 5 } }}>
      <Box sx={frame}>
        <Box sx={{ display: 'grid', gap: { xs: 5, md: 4 }, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))', lg: 'minmax(0, 2.2fr) repeat(5, minmax(0, 1fr))' } }}>
          <Box sx={{ gridColumn: { xs: '1 / -1', lg: 'auto' }, pr: { lg: 6 } }}>
            <Wordmark size={24} />
            <Typography sx={{ ...t.type.body, color: t.color.textMuted, mt: 2.5, maxWidth: 340 }}>The unified marketplace for tokenized stocks, ETFs, commodities and every other on-chain asset, across 50+ chains.</Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 3 }}>
              <Box sx={{ ml: '-9px' }}>
                <XLink size={16} />
              </Box>
            </Box>
          </Box>
          {columns.map((c) => (
            <Column key={c.title} title={c.title}>
              {c.items.map((item) => (
                <Box
                  key={item.label}
                  component="a"
                  href={item.path}
                  onClick={(e: React.MouseEvent) => {
                    e.preventDefault()
                    select(item)
                  }}
                  sx={Zg}
                >
                  {item.label}
                </Box>
              ))}
            </Column>
          ))}
          <Column title="Legal">
            {legal.map((l) => (
              <Box key={l.label} component="a" href={l.href} target="_blank" rel="noopener noreferrer" sx={Zg}>
                {l.label}
              </Box>
            ))}
          </Column>
        </Box>

        <Typography sx={{ ...t.type.small, color: t.color.textLabel, mt: { xs: 6, md: 8 }, maxWidth: 1100, lineHeight: 1.7 }}>
          {BRAND.name} is a non-custodial software interface and does not hold user funds, execute transactions or provide investment advice. Tokenized assets are issued by independent third parties and may not be available in every jurisdiction. Digital assets are highly volatile and you may lose some or all of the value you commit. Nothing on this website is an offer or solicitation to buy or sell any asset. Please read the Terms of Service and Risk Disclosure before use.
        </Typography>

        <Box sx={{ mt: { xs: 4, md: 5 }, pt: 3, borderTop: `1px solid ${t.color.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap', ...t.type.small, color: t.color.textMuted }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <span>
              © {new Date().getFullYear()} {LEGAL.entity || BRAND.name}. All rights reserved.
            </span>
            <PqBadge />
          </Box>
          {!isStandalone() && (
            <Box component="button" type="button" onClick={openInstallSheet} sx={{ all: 'unset', cursor: 'pointer', display: { xs: 'inline', md: 'none' }, ...Zg, color: t.color.textMuted }}>
              Add to home screen
            </Box>
          )}
          <Box sx={{ display: 'flex', gap: 3, alignItems: 'center' }}>
            <Box component="a" href={pub('/terms')} target="_blank" rel="noopener noreferrer" sx={{ ...Zg, color: t.color.textMuted }}>
              Terms
            </Box>
            <Box component="a" href={pub('/privacy')} target="_blank" rel="noopener noreferrer" sx={{ ...Zg, color: t.color.textMuted }}>
              Privacy
            </Box>
            <span>Your keys, your assets.</span>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
