// $RODRA: the Rodra token on BNB Chain, launched on Flap. Before the launch the page says so and warns
// against copies; once the contract address is set in scripts/rodra-token.mjs it shows the address,
// a live chart on 1-second candles and the swap to buy it.
import { useEffect, useState, type ReactNode } from 'react'
import { Box, Button, Typography } from '@mui/material'
import { useColorScheme } from '@mui/material/styles'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { RODRA_TOKEN_CA } from '../../scripts/rodra-token.mjs'
import { fmtCompact, fmtUsd } from '../lib/api'
import { pub } from '../lib/base'
import { T } from '../lib/i18n'
import { SwapWidget } from '../swap/SwapWidget'
import { SOCIAL, t } from '../theme/tokens'
import { Page, PageHero } from './common'

type Pair = { pairAddress?: string; priceUsd?: string; marketCap?: number; fdv?: number; liquidity?: { usd?: number }; volume?: { h24?: number }; priceChange?: { h24?: number }; url?: string }

function useTokenMarket(ca: string) {
  return useQuery({
    queryKey: ['rodra-token', ca],
    enabled: !!ca,
    refetchInterval: 10_000,
    queryFn: async () => {
      const r = await fetch(`https://api.dexscreener.com/tokens/v1/bsc/${ca}`)
      const pairs = (await r.json()) as Pair[]
      return pairs.sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0))[0] ?? null
    },
  })
}

const fmtTiny = (n: number) => (n >= 1 ? fmtUsd(n) : `$${n.toPrecision(4).replace(/0+$/, '')}`)

const FlapMark = ({ size = 18 }: { size?: number }) => <Box component="img" src={pub('/logos/integrations/flap.svg')} alt="" sx={{ width: size, height: size }} />

// Outlined pill link, as in the row under the address.
const pill = {
  height: 40,
  px: 2,
  minWidth: 0,
  gap: 0.75,
  borderRadius: 999,
  border: `1px solid ${t.color.border}`,
  color: t.color.text,
  fontSize: 14,
  fontWeight: 500,
  textTransform: 'none',
  whiteSpace: 'nowrap',
  '&:hover': { background: t.color.hover, borderColor: 'rgba(var(--ink),.2)' },
} as const

const label = { fontSize: 13, fontWeight: 500, color: t.color.text } as const

function Stat({ name, value, tone }: { name: ReactNode; value: string; tone?: string }) {
  return (
    <Box>
      <Typography sx={{ fontSize: 12, color: t.color.textMuted }}>{name}</Typography>
      <Typography className="notranslate" translate="no" sx={{ fontSize: 20, fontWeight: 500, mt: 0.5, color: tone ?? t.color.text, fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
    </Box>
  )
}

// Live chart from GeckoTerminal, opened on 1-second candles. Shown once the token has a DEX pool
// (after it leaves Flap's bonding curve); until then the chart lives on Flap.
function LiveChart({ pool }: { pool: string }) {
  const { mode, systemMode } = useColorScheme()
  const light = (mode === 'system' ? systemMode : mode) !== 'dark'
  const src = `https://www.geckoterminal.com/bsc/pools/${pool}?embed=1&info=0&swaps=0&grayscale=0&light_chart=${light ? 1 : 0}&chart_type=price&resolution=1s`
  return <Box component="iframe" title="$RODRA live chart" src={src} allow="clipboard-write" sx={{ display: 'block', width: '100%', height: { xs: 440, md: 560 }, border: `1px solid ${t.color.border}`, borderRadius: '12px', background: t.color.raised }} />
}

const BEFORE = [
  { en: 'Check the address character by character. Copies with similar names appear after every launch.', zh: '请逐字核对合约地址。每次发行后都会出现名称相似的仿冒代币。' },
  { en: `We post the address only here and on ${SOCIAL.handle}. We will never DM you an address or ask for your wallet’s keys.`, zh: `合约地址只在本页和 ${SOCIAL.handle} 发布。我们绝不会私信你地址，也不会索要你的钱包私钥。` },
  { en: 'The contracts are not audited. Nothing here is financial advice. Token prices can go to zero.', zh: '合约未经审计。本页内容不构成投资建议。代币价格可能归零。' },
]

export default function TokenPage() {
  const ca = RODRA_TOKEN_CA
  const { data: m, isLoading } = useTokenMarket(ca)
  const [copied, setCopied] = useState(false)
  const flap = ca ? `https://flap.sh/bnb/${ca}` : 'https://flap.sh'
  const chart = m?.url ?? `https://dexscreener.com/bsc/${ca}`
  const ch = m?.priceChange?.h24
  // The swap widget reads ?buy= to preselect the token, so the page carries it while a CA is set.
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    if (ca && params.get('buy') !== ca) setParams({ buy: ca, chain: '56', sym: 'RODRA', dec: '18' }, { replace: true })
  }, [ca, params, setParams])

  return (
    <Page maxWidth={ca ? 1200 : 880}>
      <PageHero
        label="Token"
        title={<span className="notranslate" translate="no">$RODRA</span>}
        lead={ca
          ? <T en="The Rodra token, live on BNB Chain and launched via Flap. This is the only official contract address." zh="Rodra 代币，已在 BNB Chain 上线，通过 Flap 发行。这是唯一的官方合约地址。" />
          : <T en="The Rodra token on BNB Chain, launching via Flap. The contract address will be posted here." zh="Rodra 代币，即将通过 Flap 在 BNB Chain 上发行。合约地址将在此公布。" />}
      />

      <Box sx={{ maxWidth: 840 }}>
        <Typography sx={label}><T en="Contract address" zh="合约地址" /></Typography>
        <Box sx={{ mt: 1.25, display: 'flex', alignItems: 'center', gap: 2, px: { xs: 2, md: 2.25 }, py: 1.75, borderRadius: '10px', border: `1px solid ${t.color.border}`, background: t.color.raised }}>
          <Box component="code" className="notranslate" translate="no" sx={{ flex: 1, minWidth: 0, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: { xs: 13, md: 16 }, color: ca ? t.color.text : t.color.textMuted, wordBreak: 'break-all' }}>
            {ca || <T en="Not launched yet" zh="尚未发行" />}
          </Box>
          {ca && (
            <Button onClick={() => { navigator.clipboard?.writeText(ca); setCopied(true); setTimeout(() => setCopied(false), 1500) }} sx={{ flexShrink: 0, height: 34, px: 2, minWidth: 0, borderRadius: 999, background: t.color.button, color: t.color.onButton, fontSize: 13, fontWeight: 500, textTransform: 'none', '&:hover': { background: t.color.button, opacity: 0.88 } }}>
              {copied ? <T en="Copied" zh="已复制" /> : <T en="Copy" zh="复制" />}
            </Button>
          )}
        </Box>
        <Typography sx={{ mt: 1, fontSize: 12, color: t.color.textMuted }}>BNB Chain</Typography>

        <Box className="notranslate" translate="no" sx={{ display: 'flex', gap: 1.25, mt: 3.5, flexWrap: 'wrap' }}>
          <Button component="a" href={flap} target="_blank" rel="noopener noreferrer" sx={pill}><FlapMark size={16} /> {ca ? 'Trade on Flap' : 'Flap'} ↗</Button>
          {ca && <Button component="a" href={chart} target="_blank" rel="noopener noreferrer" sx={pill}>Chart ↗</Button>}
          {ca && <Button component="a" href={`https://bscscan.com/token/${ca}`} target="_blank" rel="noopener noreferrer" sx={pill}>View on BscScan ↗</Button>}
          <Button component="a" href={SOCIAL.x} target="_blank" rel="noopener noreferrer" sx={pill}>{SOCIAL.handle} on X ↗</Button>
        </Box>
      </Box>

      {ca && (
        <>
          <Box sx={{ mt: 6, display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 3, py: 2.5, borderTop: `1px solid ${t.color.border}`, borderBottom: `1px solid ${t.color.border}` }}>
            <Stat name={<T en="Price" zh="价格" />} value={m?.priceUsd ? fmtTiny(Number(m.priceUsd)) : isLoading ? '…' : '–'} />
            <Stat name={<T en="24h" zh="24小时" />} value={ch != null ? `${ch >= 0 ? '+' : ''}${ch.toFixed(2)}%` : '–'} tone={ch == null ? undefined : ch >= 0 ? '#16A34A' : '#DC2626'} />
            <Stat name={<T en="Market cap" zh="市值" />} value={m ? fmtCompact(m.marketCap ?? m.fdv ?? 0) : '–'} />
            <Stat name={<T en="Liquidity" zh="流动性" />} value={m ? fmtCompact(m.liquidity?.usd ?? 0) : '–'} />
          </Box>

          <Box sx={{ display: 'grid', gap: 2.5, mt: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 440px' }, alignItems: 'start' }}>
            <Box sx={{ minWidth: 0 }}>
              {m?.pairAddress ? (
                <LiveChart pool={m.pairAddress} />
              ) : (
                <Box sx={{ p: { xs: 3, md: 4 }, minHeight: { md: 360 }, borderRadius: '12px', border: `1px solid ${t.color.border}`, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', gap: 2 }}>
                  <Typography sx={{ fontSize: 18, fontWeight: 500 }}>{isLoading ? <T en="Loading chart…" zh="正在加载图表…" /> : <T en="Trading on Flap’s bonding curve" zh="正在 Flap 联合曲线上交易" />}</Typography>
                  {!isLoading && <Typography sx={{ fontSize: 14, color: t.color.textSoft, lineHeight: 1.6, maxWidth: 520 }}><T en="The live chart appears here as soon as $RODRA has a PancakeSwap pool. Until then, the chart and trading are on Flap." zh="$RODRA 一旦拥有 PancakeSwap 资金池，实时图表就会显示在这里。在此之前，图表和交易都在 Flap 上。" /></Typography>}
                  {!isLoading && <Button component="a" href={flap} target="_blank" rel="noopener noreferrer" className="notranslate" translate="no" sx={pill}><FlapMark size={16} /> Trade on Flap ↗</Button>}
                </Box>
              )}
            </Box>
            <Box sx={{ minWidth: 0, display: 'flex', justifyContent: 'center' }}>
              <SwapWidget />
            </Box>
          </Box>
        </>
      )}

      <Box sx={{ maxWidth: 840, mt: 6 }}>
        <Typography sx={label}><T en="Before you buy" zh="购买之前" /></Typography>
        <Box component="ul" sx={{ m: 0, mt: 1.5, pl: 2.25, display: 'grid', gap: 1 }}>
          {BEFORE.map((b) => (
            <Typography component="li" key={b.en} sx={{ fontSize: 15, color: t.color.textSoft, lineHeight: 1.6 }}><T en={b.en} zh={b.zh} /></Typography>
          ))}
        </Box>
      </Box>
    </Page>
  )
}
