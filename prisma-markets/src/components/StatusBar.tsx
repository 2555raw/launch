// A thin bar fixed to the bottom of every app page (not the landing): live prices of the largest assets on
// the left; the live signal, links and the language switch on the right. Wide screens only, phones have the tab bar.
import { Box } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router-dom'
import { useAssets } from '../lib/api'
import { resolveImg } from '../lib/img'
import { useBnbPools } from '../lib/bnbPools'
import { currentLang, setLang } from '../lib/translate'
import { SOCIAL, t } from '../theme/tokens'
import { useStore } from '../store'
import { X_PATH } from './XLink'
import { pub } from '../lib/base'
import { CHAIN_NAME_LOGOS } from '../lib/api'
import { RODRA_TOKEN_CA } from '../../scripts/rodra-token.mjs'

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
const fmt = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const linkSx = { color: t.color.textMuted, textDecoration: 'none', transition: 'color .15s', '&:hover': { color: t.color.text } } as const

export function StatusBar() {
  const { pathname } = useLocation()
  const welcomeClosed = useStore((s) => s.welcomeScreenClosed)
  const { data } = useAssets()
  const top = [...(data?.assets ?? [])].filter((a) => a.price > 0).sort((a, b) => b.marketCap - a.marketCap).slice(0, 10)
  const tokenOf = (a: (typeof top)[number]) => a.tokens.find((tk) => tk.chainId === 56)?.address.toLowerCase()
  const { data: pools, isSuccess } = useBnbPools(top.map(tokenOf).filter((x): x is string => !!x))
  const { data: bnb } = useBnbUsd()
  if (pathname === '/' && !welcomeClosed) return null
  const lang = currentLang()
  return (
    <>
    <Box aria-hidden sx={{ display: { xs: 'none', md: 'block' }, height: STATUS_BAR_H }} />
    <Box component="aside" aria-label="Market status" sx={{ display: { xs: 'none', md: 'flex' }, position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 1200, height: STATUS_BAR_H, alignItems: 'center', gap: 2, px: 2, background: 'rgba(var(--page-rgb),.92)', backdropFilter: 'blur(10px)', borderTop: `1px solid ${t.color.border}`, fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 2.25, overflow: 'hidden', whiteSpace: 'nowrap', WebkitMaskImage: 'linear-gradient(90deg, #000 92%, transparent)', maskImage: 'linear-gradient(90deg, #000 92%, transparent)' }}>
        {!!bnb && (
          <Box component="span" title="BNB" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, fontWeight: 600, color: t.color.text }}>
            <Box component="img" src={CHAIN_NAME_LOGOS['BNB Chain']} alt="" sx={{ width: 14, height: 14, borderRadius: '50%' }} />
            <Box component="span" className="notranslate" translate="no" sx={{ color: t.color.textMuted }}>BNB</Box>
            {fmt(bnb)}
          </Box>
        )}
        {top.map((a) => {
          const ch = pools?.[tokenOf(a) ?? '']?.change24h
          return (
            <Box key={a.ticker} component={Link} to={`/assets/${a.ticker}`} title={a.name} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, color: t.color.text, textDecoration: 'none', fontWeight: 600, '&:hover': { color: '#1346E7' } }}>
              {a.logo ? <Box component="img" src={resolveImg(a.logo)} alt="" sx={{ width: 14, height: 14, borderRadius: '50%', objectFit: 'cover' }} /> : <Box component="span" className="notranslate" translate="no" sx={{ color: t.color.textMuted }}>{a.ticker}</Box>}
              {fmt(a.price)}
              {ch != null && <Box component="span" sx={{ fontWeight: 500, color: ch >= 0 ? '#16A34A' : '#DC2626' }}>{ch >= 0 ? '+' : ''}{ch.toFixed(2)}%</Box>}
            </Box>
          )
        })}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75, flexShrink: 0, color: t.color.textMuted }}>
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, fontWeight: 600, color: isSuccess ? '#16A34A' : t.color.textMuted }}>
          <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', background: 'currentColor', '@keyframes livePulse': { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.35 } }, animation: isSuccess ? 'livePulse 2s ease-in-out infinite' : 'none' }} />
          {isSuccess ? 'Live' : 'Connecting'}
        </Box>
        <Box component="span" sx={{ width: '1px', height: 14, background: t.color.border }} />
        <Box component="a" href={RODRA_TOKEN_CA ? `https://flap.sh/bnb/${RODRA_TOKEN_CA}` : 'https://flap.sh'} target="_blank" rel="noopener noreferrer" title={RODRA_TOKEN_CA ? `Rodra token on Flap: ${RODRA_TOKEN_CA}` : 'Rodra token on Flap, soon'} className="notranslate" translate="no" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, height: 20, pl: 0.4, pr: 0.9, borderRadius: '6px', background: '#0A0A0A', color: '#D0FF00', fontWeight: 600, textDecoration: 'none', transition: 'opacity .15s', '&:hover': { opacity: 0.85 } }}>
          <Box component="img" src={pub('/logos/integrations/flap.svg')} alt="" sx={{ width: 16, height: 16 }} />
          {RODRA_TOKEN_CA ? '$RODRA' : 'Flap · soon'}
        </Box>
        <Box component="a" href={SOCIAL.x} target="_blank" rel="noopener noreferrer" aria-label="Rodra on X" sx={{ ...linkSx, display: 'inline-flex' }}>
          <svg width={12} height={12} viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d={X_PATH} /></svg>
        </Box>
        <Box component={Link} to="/quantum" sx={linkSx}>Quantum</Box>
        <Box component={Link} to="/contracts" sx={linkSx}>Contracts</Box>
        <Box component={Link} to="/docs" sx={linkSx}>Docs</Box>
        <Box component={Link} to="/terms" sx={linkSx}>Terms</Box>
        <Box component={Link} to="/privacy" sx={linkSx}>Privacy</Box>
        <Box component="span" sx={{ width: '1px', height: 14, background: t.color.border }} />
        <Box className="notranslate" translate="no" sx={{ display: 'inline-flex', gap: 0.5 }}>
          {(['en', 'zh'] as const).map((l, i) => (
            <Box key={l} component="span" sx={{ display: 'inline-flex', gap: 0.5 }}>
              {i > 0 && <span>/</span>}
              <Box component="button" type="button" onClick={() => lang !== l && setLang(l)} aria-pressed={lang === l} sx={{ border: 0, p: 0, background: 'none', font: 'inherit', cursor: lang === l ? 'default' : 'pointer', fontWeight: lang === l ? 700 : 400, color: lang === l ? '#1346E7' : t.color.textMuted, '&:hover': { color: lang === l ? '#1346E7' : t.color.text } }}>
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
