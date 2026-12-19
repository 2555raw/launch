import { Box } from '@mui/material'

// Film grain, drawn once as an SVG turbulence tile.
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`
const LINE = 'rgba(255,255,255,.22)'
// Blue, warm white and brown clouds, as on the hero.
const SKY = [
  { c: '#9A6447', x: '-20%', y: '-30%', s: '90%' },
  { c: '#F3E9E0', x: '35%', y: '30%', s: '55%' },
  { c: '#8A5739', x: '55%', y: '40%', s: '80%' },
  { c: '#A87150', x: '30%', y: '-40%', s: '60%' },
  { c: '#2A1A12', x: '70%', y: '-35%', s: '55%' },
]

// The site's one panel background: brand blue with soft light, grain and a few hairline rules.
// Only black, white and blue; content sits on it directly or in a dark glass card.
export function BlueField({ lines = true, lineX = ['14%', '22%', '86%'], lineY = ['88%'] }: { lines?: boolean; lineX?: string[]; lineY?: string[] }) {
  return (
    <Box aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', background: 'linear-gradient(125deg, #A26C4E 0%, #D9BFA9 42%, #C9A88F 70%, #7A4C32 100%)' }}>
      {SKY.map((b, i) => <Box key={i} sx={{ position: 'absolute', left: b.x, top: b.y, width: b.s, aspectRatio: '1', borderRadius: '50%', background: `radial-gradient(circle, ${b.c} 0%, transparent 66%)`, filter: 'blur(24px)' }} />)}
      <Box sx={{ position: 'absolute', inset: 0, background: 'rgba(60,30,18,.1)' }} />
      <Box sx={{ position: 'absolute', inset: 0, backgroundImage: GRAIN, opacity: 0.35, mixBlendMode: 'overlay' }} />
      {lines && lineX.map((x) => <Box key={x} sx={{ position: 'absolute', top: 0, bottom: 0, left: x, borderLeft: `1px solid ${LINE}` }} />)}
      {lines && lineY.map((y) => <Box key={y} sx={{ position: 'absolute', left: 0, right: 0, top: y, borderTop: `1px solid ${LINE}` }} />)}
    </Box>
  )
}

// The dark glass card that sits on a BlueField.
export const glass = { background: 'rgba(14,20,30,.4)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)', border: '1px solid rgba(var(--ink),.08)' } as const
