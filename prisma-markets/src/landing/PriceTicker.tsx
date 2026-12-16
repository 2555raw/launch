import { Box } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Marquee } from '../components/ui'
import { useAssets } from '../lib/api'
import { resolveImg } from '../lib/img'

type Pair = { baseToken?: { address?: string }; priceChange?: { h24?: number }; liquidity?: { usd?: number } }

// 24h change per BNB Chain token, from the most liquid DexScreener pair of each.
function useChanges(addrs: string[]) {
  return useQuery({
    queryKey: ['ticker-changes', addrs.join(',')],
    enabled: addrs.length > 0,
    staleTime: 60_000,
    refetchInterval: 120_000,
    queryFn: async () => {
      const out: Record<string, number> = {}
      const best: Record<string, number> = {}
      for (let i = 0; i < addrs.length; i += 30) {
        const r = await fetch(`https://api.dexscreener.com/tokens/v1/bsc/${addrs.slice(i, i + 30).join(',')}`)
        if (!r.ok) continue
        for (const p of (await r.json()) as Pair[]) {
          const a = p.baseToken?.address?.toLowerCase()
          const liq = p.liquidity?.usd ?? 0
          if (!a || p.priceChange?.h24 == null || liq < (best[a] ?? -1)) continue
          best[a] = liq
          out[a] = p.priceChange.h24
        }
      }
      return out
    },
  })
}

const fmtPrice = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

// A thin strip of live prices under the header: every asset on Rodra, largest first.
export function PriceTicker() {
  const { data } = useAssets()
  const assets = [...(data?.assets ?? [])].filter((a) => a.price > 0).sort((a, b) => b.marketCap - a.marketCap)
  const tokenOf = (a: (typeof assets)[number]) => a.tokens?.find((tk) => tk.chainId === 56)?.address?.toLowerCase()
  const { data: changes } = useChanges(assets.map(tokenOf).filter((x): x is string => !!x))
  if (!assets.length) return <Box sx={{ height: 36 }} />
  return (
    <Marquee duration={Math.max(40, assets.length * 3.5)} sx={{ height: 36, display: 'flex', alignItems: 'center' }}>
      {assets.map((a) => {
        const ch = changes?.[tokenOf(a) ?? '']
        return (
          <Box key={a.ticker} component={Link} to={`/assets/${a.ticker}`} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 2.25, fontSize: 12.5, fontVariantNumeric: 'tabular-nums', color: 'var(--c-text)', textDecoration: 'none', whiteSpace: 'nowrap', '&:hover .tk': { color: '#1346E7' } }}>
            {a.logo && <Box component="img" src={resolveImg(a.logo)} alt="" sx={{ width: 16, height: 16, borderRadius: '50%', objectFit: 'cover' }} />}
            <Box component="span" className="tk notranslate" translate="no" sx={{ fontWeight: 600, transition: 'color .15s' }}>{a.ticker}</Box>
            <Box component="span" sx={{ opacity: 0.75 }}>{fmtPrice(a.price)}</Box>
            {ch != null && (
              <Box component="span" sx={{ fontWeight: 600, color: ch >= 0 ? '#16A34A' : '#DC2626' }}>
                {ch >= 0 ? '▲' : '▼'} {Math.abs(ch).toFixed(2)}%
              </Box>
            )}
          </Box>
        )
      })}
    </Marquee>
  )
}
