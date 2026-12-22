// The bar along the bottom of every app page: BNB, a moving tape of Chinese and US companies, and the site's own links.
import { Avatar, Box } from '@mui/material'
import { Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { t } from '../theme/tokens'
import { T, tr } from '../lib/i18n'
import { PERP_MARKETS, usePerpStats } from '../lib/aster'
import { price } from '../lib/perpFormat'
import { Lang, SIDE, isApp } from './Header'

export const BAR = 38
const num = { fontVariantNumeric: 'tabular-nums' } as const

// Chinese and US companies, alternating, so the tape is a mix of both.
const CN = PERP_MARKETS.filter((m) => m.region === 'cn'), US = PERP_MARKETS.filter((m) => m.region === 'us')
const MIX = Array.from({ length: Math.max(CN.length, US.length) }, (_, i) => [US[i], CN[i]]).flat().filter(Boolean)

const compact = (v: number) => `$${Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(v)}`
const Chg = ({ v }: { v?: number }) => v == null ? null : (
  <Box component="span" sx={{ color: v >= 0 ? t.color.up : t.color.red, whiteSpace: 'nowrap' }}>{v >= 0 ? '▲' : '▼'} {Math.abs(v).toFixed(2)}%</Box>
)

function useBnb() {
  return useQuery({
    queryKey: ['bnb-24h'], refetchInterval: 15_000, staleTime: 10_000, retry: 1,
    queryFn: async () => {
      const d = (await (await fetch('https://fapi.asterdex.com/fapi/v1/ticker/24hr?symbol=BNBUSDT')).json()) as { lastPrice: string; priceChangePercent: string; quoteVolume: string }
      return { price: +d.lastPrice, change: +d.priceChangePercent, volume: +d.quoteVolume }
    },
  })
}

const link = { color: t.color.textMuted, textDecoration: 'none', fontSize: 12, '&:hover': { color: t.color.text }, '&[aria-current="page"]': { color: t.color.text, fontWeight: 600 } } as const

export function StatusBar() {
  const { pathname } = useLocation()
  const stats = usePerpStats().data
  const bnb = useBnb().data
  if (!isApp(pathname)) return null
  const items = (k: string) => MIX.map((m) => {
    const s = stats?.[m.symbol]
    return (
      <Box component={Link} key={m.symbol + k} to={`/trade/${m.ticker}`} tabIndex={-1} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1.5, height: BAR, color: t.color.text, textDecoration: 'none', fontSize: 12, borderRight: `1px solid ${t.color.border}`, whiteSpace: 'nowrap', ...num, '&:hover': { background: t.color.hover } }}>
        <Avatar src={m.logo} alt="" sx={{ width: 16, height: 16, background: '#fff' }}>{m.ticker[0]}</Avatar>
        <b>{m.ticker}</b>
        <span>{s ? `$${price(s.mark)}` : '-'}</span>
        <Chg v={s?.change} />
      </Box>
    )
  })
  return (
    <Box component="footer" aria-label={tr('Market bar', '行情栏')} sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'stretch', position: 'fixed', zIndex: 20, left: SIDE, right: 0, bottom: 0, height: BAR, background: t.color.page, borderTop: `1px solid ${t.color.border}`, fontSize: 12 }}>
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1.75, flexShrink: 0, borderRight: `1px solid ${t.color.border}`, whiteSpace: 'nowrap', ...num }}>
        <Box component="img" src="/logos/bnb.svg" alt="" sx={{ width: 16, height: 16 }} />
        <b>BNB</b>
        <span>{bnb ? `$${bnb.price.toFixed(2)}` : '-'}</span>
        <Chg v={bnb?.change} />
        {bnb && <Box component="span" sx={{ color: t.color.textLabel, display: { md: 'none', lg: 'inline' } }}>Vol {compact(bnb.volume)}</Box>}
      </Box>
      <Box aria-hidden sx={{ flex: 1, minWidth: 0, overflow: 'hidden', maskImage: 'linear-gradient(90deg, transparent, #000 24px, #000 calc(100% - 24px), transparent)', '&:hover > div': { animationPlayState: 'paused' } }}>
        <Box sx={{ display: 'flex', width: 'max-content', animation: 'tape 90s linear infinite', '@keyframes tape': { to: { transform: 'translateX(-50%)' } }, '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}>
          {items('a')}{items('b')}
        </Box>
      </Box>
      <Box component="nav" aria-label={tr('Site', '网站')} sx={{ display: 'inline-flex', alignItems: 'center', gap: 2, px: 2, flexShrink: 0, borderLeft: `1px solid ${t.color.border}` }}>
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, color: t.color.up, fontWeight: 600, fontSize: 12 }}>
          <Box component="span" aria-hidden sx={{ width: 7, height: 7, borderRadius: '50%', background: t.color.up }} /><T en="Live" zh="实时" />
        </Box>
        {([['/privacy', 'Privacy', '隐私'], ['/terms', 'Terms', '条款'], ['/docs', 'Docs', '文档']] as const).map(([to, en, zh]) => (
          <Box key={to} component={Link} to={to} aria-current={pathname === to ? 'page' : undefined} sx={link}>{tr(en, zh)}</Box>
        ))}
        <Lang />
      </Box>
    </Box>
  )
}
