import { Box } from '@mui/material'

// Film grain, drawn once as an SVG turbulence tile.
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`
const LINE = 'rgba(255,255,255,.16)'

// The site's one panel background: brand blue with soft light, grain and a few hairline rules.
// Only black, white and blue; content sits on it directly or in a dark glass card.
export function BlueField({ lines = true, lineX = ['14%', '22%', '86%'], lineY = ['88%'] }: { lines?: boolean; lineX?: string[]; lineY?: string[] }) {
  return (
    <Box aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', background: 'radial-gradient(70% 90% at 12% 20%, #3B66F0 0%, rgba(59,102,240,0) 60%), radial-gradient(60% 80% at 88% 85%, #0F37C4 0%, rgba(15,55,196,0) 65%), #1346E7' }}>
      <Box sx={{ position: 'absolute', inset: 0, backgroundImage: GRAIN, opacity: 0.35, mixBlendMode: 'overlay' }} />
      {lines && lineX.map((x) => <Box key={x} sx={{ position: 'absolute', top: 0, bottom: 0, left: x, borderLeft: `1px solid ${LINE}` }} />)}
      {lines && lineY.map((y) => <Box key={y} sx={{ position: 'absolute', left: 0, right: 0, top: y, borderTop: `1px solid ${LINE}` }} />)}
    </Box>
  )
}

// The dark glass card that sits on a BlueField.
export const glass = { background: 'rgba(8,10,24,.55)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)', border: '1px solid rgba(255,255,255,.08)' } as const
