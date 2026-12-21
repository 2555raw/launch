// A thin bar fixed to the bottom of every app page (not the landing): live prices of the largest assets on
// the left; the live signal, links and the language switch on the right. Wide screens only, phones have the tab bar.
import { Box } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router-dom'
import { currentLang, setLang } from '../lib/translate'
import { SOCIAL, t } from '../theme/tokens'
import { useStore } from '../store'
import { X_PATH } from './XLink'
import { T, tr } from '../lib/i18n'
import { pub } from '../lib/base'
import { CHAIN_NAME_LOGOS, useAssets } from '../lib/api'
import { resolveImg } from '../lib/img'
import { useBnbPools } from '../lib/bnbPools'
import { GOLD, OIL, Pixels, SILVER, type Sprite } from './PixelSprite'
import { RODRA_TOKEN_CA } from '../../scripts/rodra-token.mjs'
import { isStandalone } from '../lib/pwa'

// BNB in USD, from the same aggregator the swap uses.
function useBnbUsd() {
  return useQuery({
    queryKey: ['bnb-usd'],
    staleTime: 60_000,
    refetchInterval: 60_000,
    queryFn: async () => {
      const r = await fetch('https://li.quest/v1/token?chain=56&token=0x0000000000000000000000000000000000000000')
      const j = (await r.json()) as { priceUSD?: string }
      return Number(j.priceUSD ?? 0)
    },
  })
}

export const STATUS_BAR_H = 30
const WBNB = '0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c'
const SPRITES: Record<string, Sprite> = { XAUT: GOLD, SLV: SILVER, USO: OIL }
const fmtBig = (n: number) => `$${n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : (n / 1e3).toFixed(0) + 'K'}`
const Change = ({ ch }: { ch: number }) => (
  <Box component="span" sx={{ fontWeight: 500, color: ch >= 0 ? t.color.up : '#DC2626' }}>{ch >= 0 ? '▲' : '▼'} {Math.abs(ch).toFixed(2)}%</Box>
)
const fmt = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const linkSx = { color: t.color.textMuted, textDecoration: 'none', transition: 'color .15s', '&:hover': { color: t.color.text } } as const

export function StatusBar() {
  const { pathname } = useLocation()
  const welcomeClosed = useStore((s) => s.welcomeScreenClosed)
  const { data: bnb, isSuccess } = useBnbUsd()
  const { data } = useAssets()
  const all = data?.assets ?? []
  // Gold, silver and oil, then the three largest Chinese stocks by onchain market cap.
  const pick = [
    ...([['XAUT', tr('Gold', '黄金')], ['SLV', tr('Silver', '白银')], ['USO', tr('Oil', '原油')]] as const).map(([tk, label]) => ({ a: all.find((x) => x.ticker === tk), label })),
    ...all.filter((x) => x.category === 'Stocks').sort((x, y) => y.marketCap - x.marketCap).slice(0, 3).map((a) => ({ a, label: a.ticker })),
  ].filter((x): x is { a: NonNullable<typeof x.a>; label: string } => !!x.a && x.a.price > 0)
  const tokenOf = (a: (typeof pick)[number]['a']) => a.tokens.find((tk) => tk.chainId === 56)?.address.toLowerCase()
  const { data: pools } = useBnbPools([WBNB, ...pick.map((x) => tokenOf(x.a)).filter((x): x is string => !!x)])
  const bnbPool = pools?.[WBNB]
  if (pathname === '/' && !welcomeClosed) return null
  const lang = currentLang()
  return (
    <>
    <Box aria-hidden sx={{ display: { xs: 'none', md: 'block' }, height: STATUS_BAR_H }} />
    <Box component="aside" aria-label="Market status" className="notranslate" translate="no" sx={{ display: { xs: 'none', md: 'flex' }, position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 1200, height: STATUS_BAR_H, alignItems: 'center', gap: 2, px: 2, background: 'rgba(var(--page-rgb),.92)', backdropFilter: 'blur(10px)', borderTop: `1px solid ${t.color.border}`, fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 2.25, overflow: 'hidden', whiteSpace: 'nowrap', }}>
        {!!bnb && (
          <Box component="span" title="BNB" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, fontWeight: 600, color: t.color.text }}>
            <Box component="img" src={CHAIN_NAME_LOGOS['BNB Chain']} alt="" sx={{ width: 14, height: 14, borderRadius: '50%' }} />
            <Box component="span" className="notranslate" translate="no" sx={{ color: t.color.textMuted }}>BNB</Box>
            {fmt(bnb)}
            {bnbPool?.change24h != null && <Change ch={bnbPool.change24h} />}
            {!!bnbPool?.volume24h && <Box component="span" title={tr('24h volume on the main BNB/USDT pool', 'BNB/USDT 主池 24 小时成交量')} sx={{ fontWeight: 500, color: t.color.textMuted }}>{tr('Vol', '成交量')} {fmtBig(bnbPool.volume24h)}</Box>}
          </Box>
        )}
        {pick.map(({ a, label }) => {
          const ch = pools?.[tokenOf(a) ?? '']?.change24h
          return (
            <Box key={a.ticker} component={Link} to={`/assets/${a.ticker}`} title={a.name} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, fontWeight: 600, color: t.color.text, textDecoration: 'none', '&:hover .lb': { textDecoration: 'underline' } }}>
              {SPRITES[a.ticker] ? <Pixels sprite={SPRITES[a.ticker]} small /> : a.logo && <Box component="img" src={resolveImg(a.logo)} alt="" sx={{ width: 14, height: 14, borderRadius: '50%', objectFit: 'cover' }} />}
              <Box component="span" className="lb notranslate" translate="no" sx={{ color: t.color.textMuted, transition: 'color .15s' }}>{label}</Box>
              {fmt(a.price)}
              {ch != null && <Change ch={ch} />}
            </Box>
          )
        })}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75, flexShrink: 0, color: t.color.textMuted }}>
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, fontWeight: 600, color: isSuccess ? t.color.up : t.color.textMuted }}>
          <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', background: 'currentColor', '@keyframes livePulse': { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.35 } }, animation: isSuccess ? 'livePulse 2s ease-in-out infinite' : 'none' }} />
          <T en={isSuccess ? 'Live' : 'Connecting'} zh={isSuccess ? '实时' : '连接中'} />
        </Box>
        <Box component="span" sx={{ width: '1px', height: 14, background: t.color.border }} />
        {!isStandalone() && (
          <Box component={Link} to="/app" aria-label={tr('Get the app', '下载应用')} title={tr('Get the app', '下载应用')} sx={{ ...linkSx, display: 'inline-flex' }}>
            <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" /></svg>
          </Box>
        )}
        <Box component={Link} to="/notifications" aria-label={tr('Notifications', '通知')} title={tr('Notifications', '通知')} sx={{ ...linkSx, display: 'inline-flex' }}>
          <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16ZM10 20.5a2.2 2.2 0 0 0 4 0" /></svg>
        </Box>
        <Box component="a" href={SOCIAL.x} target="_blank" rel="noopener noreferrer" aria-label="Baoqi on X" sx={{ ...linkSx, display: 'inline-flex' }}>
          <svg width={12} height={12} viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d={X_PATH} /></svg>
        </Box>
        <Box component="a" href={RODRA_TOKEN_CA ? `https://flap.sh/bnb/${RODRA_TOKEN_CA}` : 'https://flap.sh'} target="_blank" rel="noopener noreferrer" aria-label={RODRA_TOKEN_CA ? '$BAOQI token on Flap' : 'Flap'} title={RODRA_TOKEN_CA ? `$BAOQI on Flap: ${RODRA_TOKEN_CA}` : 'Baoqi on Flap, soon'} sx={{ ...linkSx, display: 'inline-flex' }}>
          <Box component="span" aria-hidden sx={{ width: 13, height: 13, background: 'currentColor', WebkitMask: `url(${pub('/logos/integrations/flap.svg')}) center / contain no-repeat`, mask: `url(${pub('/logos/integrations/flap.svg')}) center / contain no-repeat` }} />
        </Box>
        <Box component="span" sx={{ width: '1px', height: 14, background: t.color.border }} />
        <Box component={Link} to="/privacy" sx={linkSx}><T en="Privacy" zh="隐私" /></Box>
        <Box component={Link} to="/terms" sx={linkSx}><T en="Terms" zh="条款" /></Box>
        <Box component={Link} to="/docs" sx={linkSx}><T en="Docs" zh="文档" /></Box>
        <Box component="span" sx={{ width: '1px', height: 14, background: t.color.border }} />
        <Box className="notranslate" translate="no" sx={{ display: 'inline-flex', gap: 0.5 }}>
          {(['en', 'zh'] as const).map((l, i) => (
            <Box key={l} component="span" sx={{ display: 'inline-flex', gap: 0.5 }}>
              {i > 0 && <span>/</span>}
              <Box component="button" type="button" onClick={() => lang !== l && setLang(l)} aria-pressed={lang === l} sx={{ border: 0, p: 0, background: 'none', font: 'inherit', cursor: lang === l ? 'default' : 'pointer', fontWeight: lang === l ? 700 : 400, color: lang === l ? t.color.text : t.color.textMuted, '&:hover': { color: t.color.text } }}>
                {l === 'en' ? 'EN' : '中文'}
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
    </>
  )
}
