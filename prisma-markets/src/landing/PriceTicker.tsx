import { Box } from '@mui/material'
import { Link } from 'react-router-dom'
import { Marquee } from '../components/ui'
import { useAssets } from '../lib/api'
import { resolveImg } from '../lib/img'
import { useBnbPools } from '../lib/bnbPools'

const fmtPrice = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

// A thin strip of live prices under the header: every asset on Rodra, largest first.
export function PriceTicker() {
  const { data } = useAssets()
  const assets = [...(data?.assets ?? [])].filter((a) => a.price > 0).sort((a, b) => b.marketCap - a.marketCap)
  const tokenOf = (a: (typeof assets)[number]) => a.tokens?.find((tk) => tk.chainId === 56)?.address?.toLowerCase()
  const { data: pools } = useBnbPools(assets.map(tokenOf).filter((x): x is string => !!x))
  if (!assets.length) return <Box sx={{ height: 36 }} />
  return (
    <Marquee duration={Math.max(40, assets.length * 3.5)} sx={{ height: 36, display: 'flex', alignItems: 'center' }}>
      {assets.map((a) => {
        const ch = pools?.[tokenOf(a) ?? '']?.change24h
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
