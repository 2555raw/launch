// $RODRA: the Rodra token on BNB Chain, launched on Flap. Before the launch the page says so and warns
// against copies; once the contract address is set in scripts/rodra-token.mjs it shows live market data.
import { useState } from 'react'
import { Box, Button, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { RODRA_TOKEN_CA } from '../../scripts/rodra-token.mjs'
import { fmtCompact, fmtUsd } from '../lib/api'
import { pub } from '../lib/base'
import { Bt, Lt } from '../theme/styles'
import { SOCIAL, t } from '../theme/tokens'
import { Page, PageHero, Panel } from './common'

type Pair = { priceUsd?: string; marketCap?: number; fdv?: number; liquidity?: { usd?: number }; volume?: { h24?: number }; priceChange?: { h24?: number }; url?: string; baseToken?: { symbol?: string; name?: string } }

function useTokenMarket(ca: string) {
  return useQuery({
    queryKey: ['rodra-token', ca],
    enabled: !!ca,
    refetchInterval: 30_000,
    queryFn: async () => {
      const r = await fetch(`https://api.dexscreener.com/tokens/v1/bsc/${ca}`)
      const pairs = (await r.json()) as Pair[]
      return pairs.sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0))[0] ?? null
    },
  })
}

const fmtTiny = (n: number) => (n >= 1 ? fmtUsd(n) : `$${n.toPrecision(4).replace(/0+$/, '')}`)

const FlapMark = ({ size = 18 }: { size?: number }) => <Box component="img" src={pub('/logos/integrations/flap.svg')} alt="" sx={{ width: size, height: size }} />

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <Box>
      <Typography sx={{ fontSize: 12, color: t.color.textMuted }}>{label}</Typography>
      <Typography sx={{ fontSize: 22, fontWeight: 500, mt: 0.5, color: tone ?? t.color.text, fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
    </Box>
  )
}

export default function TokenPage() {
  const ca = RODRA_TOKEN_CA
  const { data: m, isLoading } = useTokenMarket(ca)
  const [copied, setCopied] = useState(false)
  const flap = ca ? `https://flap.sh/bnb/${ca}` : 'https://flap.sh'
  const ch = m?.priceChange?.h24
  return (
    <Page maxWidth={880}>
      <PageHero label="Token" title={<>$RODRA</>} lead="The Rodra token on BNB Chain, launched on Flap." />
      {!ca ? (
        <Panel sx={{ p: { xs: 3, md: 4 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ width: 44, height: 44, borderRadius: '12px', background: '#0A0A0A', display: 'grid', placeItems: 'center' }}><FlapMark size={26} /></Box>
            <Box>
              <Typography sx={{ fontSize: 18, fontWeight: 500 }}>Launching soon on Flap</Typography>
              <Typography sx={{ fontSize: 13, color: t.color.textMuted }}>BNB Chain</Typography>
            </Box>
          </Box>
          <Typography sx={{ mt: 2.5, fontSize: 14, color: t.color.textSoft, lineHeight: 1.6 }}>
            The contract address will be posted here and on {SOCIAL.handle} at launch. Until then, any token that calls itself Rodra is not ours. Always check the address on this page before you buy.
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.5, mt: 3, flexWrap: 'wrap' }}>
            <Button component="a" href={SOCIAL.x} target="_blank" rel="noopener noreferrer" sx={Bt}>Follow {SOCIAL.handle}</Button>
            <Button component="a" href={flap} target="_blank" rel="noopener noreferrer" sx={Lt}>Open Flap ↗</Button>
          </Box>
        </Panel>
      ) : (
        <>
          <Panel sx={{ p: { xs: 3, md: 4 } }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 3 }}>
              <Stat label="Price" value={m?.priceUsd ? fmtTiny(Number(m.priceUsd)) : isLoading ? '…' : '–'} />
              <Stat label="24h" value={ch != null ? `${ch >= 0 ? '+' : ''}${ch.toFixed(2)}%` : '–'} tone={ch == null ? undefined : ch >= 0 ? '#16A34A' : '#DC2626'} />
              <Stat label="Market cap" value={m ? fmtCompact(m.marketCap ?? m.fdv ?? 0) : '–'} />
              <Stat label="Liquidity" value={m ? fmtCompact(m.liquidity?.usd ?? 0) : '–'} />
            </Box>
            {!isLoading && !m && <Typography sx={{ mt: 2, fontSize: 13, color: t.color.textMuted }}>No pool yet: while it is on Flap’s bonding curve, trade it on Flap.</Typography>}
          </Panel>
          <Panel sx={{ p: { xs: 3, md: 4 }, mt: 2.5 }}>
            <Typography sx={{ fontSize: 12, color: t.color.textMuted }}>Contract address (BNB Chain)</Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 1, flexWrap: 'wrap' }}>
              <Box component="code" className="notranslate" translate="no" sx={{ fontSize: 14, wordBreak: 'break-all' }}>{ca}</Box>
              <Button onClick={() => { navigator.clipboard?.writeText(ca); setCopied(true); setTimeout(() => setCopied(false), 1500) }} sx={{ ...Lt, height: 30, fontSize: 12 }}>{copied ? 'Copied' : 'Copy'}</Button>
            </Box>
            <Box sx={{ display: 'flex', gap: 1.5, mt: 3, flexWrap: 'wrap' }}>
              <Button component={Link} to={`/?buy=${ca}&chain=56&sym=RODRA&dec=18#swap`} sx={Bt}>Buy $RODRA</Button>
              <Button component="a" href={flap} target="_blank" rel="noopener noreferrer" sx={{ ...Lt, gap: 1 }}><FlapMark size={16} /> Flap ↗</Button>
              <Button component="a" href={`https://bscscan.com/token/${ca}`} target="_blank" rel="noopener noreferrer" sx={Lt}>BscScan ↗</Button>
              <Button component="a" href={m?.url ?? `https://dexscreener.com/bsc/${ca}`} target="_blank" rel="noopener noreferrer" sx={Lt}>DexScreener ↗</Button>
            </Box>
          </Panel>
        </>
      )}
    </Page>
  )
}
