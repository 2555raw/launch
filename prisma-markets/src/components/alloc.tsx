import { Box, Typography } from '@mui/material'
import { t } from '../theme/tokens'

// Colours for allocation segments, in the order the assets are listed.
export const PALETTE = ['#B07B57', '#70452D', '#F7F1EC', '#C9A68B', '#4F301F', '#E0C9B7', '#B9B2A8', '#B08363', '#7A7F73', '#E4D8C8', '#85543A', '#33200F']
// Each asset in its own brand colour where it has one, so a bar reads at a glance (Alibaba orange, PDD red...).
const BRAND: Record<string, string> = {
  BABA: '#FF6A00', TCENT: '#0052D9', PDD: '#E02E24', BILI: '#4FC3F7', FUTU: '#1A2FA8', TCOM: '#287DFA', NIO: '#00A3B4',
  JD: '#B3121B', BIDU: '#2932E1', NTES: '#8A1538', LI: '#5C6B7A', XIAO: '#FF8A3D', MEIT: '#FFC300', BANKC: '#7A1F2B',
  FXI: '#111111', KWEB: '#6B4FBB', XAUT: '#E0B23A', GLD: '#C99A2E', IAU: '#F0CF6A', SLV: '#AEB4BD', SIL: '#8D96A3',
  PPLT: '#D5D9DE', PALL: '#6E7781', USO: '#2B2B2B', BNO: '#4A3B2F', COPX: '#B87333', URA: '#7BC043', REMX: '#9B6BC4',
}
export const colorFor = (ticker: string | undefined, i: number) => (ticker && BRAND[ticker.toUpperCase()]) || PALETTE[i % PALETTE.length]
export const fmtPctPlain = (n: number) => `${n.toFixed(n >= 10 ? 0 : 1)}%`

// A stacked allocation bar: one segment per asset, sized by target weight.
export function AllocBar({ assets, height = 10 }: { assets: { ticker: string; weight: number }[]; height?: number }) {
  return (
    <Box sx={{ display: 'flex', height, borderRadius: height / 2, overflow: 'hidden', background: t.color.tile, gap: '2px' }}>
      {assets.map((a, i) => (
        <Box key={a.ticker} title={`${a.ticker} ${fmtPctPlain(a.weight)}`} sx={{ width: `${a.weight}%`, background: colorFor(a.ticker, i), transition: 'width .3s ease' }} />
      ))}
    </Box>
  )
}

// The legend under a bar: a dot, the ticker and the weight for each asset, with the tail folded into "+n".
export function AllocLegend({ assets, max = 8 }: { assets: { ticker: string; weight: number }[]; max?: number }) {
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '4px 10px' }}>
      {assets.slice(0, max).map((w, i) => (
        <Typography key={w.ticker} sx={{ fontSize: 12, color: t.color.textMuted, display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
          <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', background: colorFor(w.ticker, i), display: 'inline-block' }} /> {w.ticker} {fmtPctPlain(w.weight)}
        </Typography>
      ))}
      {assets.length > max && <Typography sx={{ fontSize: 12, color: t.color.textLabel }}>+{assets.length - max}</Typography>}
    </Box>
  )
}
