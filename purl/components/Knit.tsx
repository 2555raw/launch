import type React from 'react'
// Knit identicons and banners: deterministic patterns in the yarn colours of the brand photo,
// built from a string (a wallet address, a circle name). No images are fetched.
const YARN = ['#d9dbe0', '#f4f5f7', '#9ea2a9', '#3a3b3f', '#c0c3c9', '#6b6e75', '#f6f1ea']

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

export function KnitAvatar({ seed, size = 36, className = '' }: { seed: string; size?: number; className?: string }) {
  const r = hash(seed.toLowerCase())
  const bg = YARN[Math.floor(r() * 6)]
  let fg = YARN[Math.floor(r() * 7)]
  if (fg === bg) fg = '#f6f1ea'
  const cells: string[] = []
  // 7x7, mirrored left-right and top-bottom like a knit motif
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 4; x++)
      if (r() > 0.52) for (const [a, b] of [[x, y], [6 - x, y], [x, 6 - y], [6 - x, 6 - y]]) cells.push(`M${a} ${b}h1v1h-1z`)
  return (
    <svg width={size} height={size} viewBox="-1 -1 9 9" className={`shrink-0 rounded-[6px] ${className}`} aria-hidden shapeRendering="crispEdges">
      <rect x="-1" y="-1" width="9" height="9" fill={bg} />
      <path d={cells.join('')} fill={fg} />
    </svg>
  )
}

/** A wide band of knit rows, used as a profile banner. */
export function KnitBanner({ seed, className = '' }: { seed: string; className?: string }) {
  const r = hash(seed.toLowerCase() + ':banner')
  const rows = 14
  const cols = 96
  // Fisher-Yates, so server and browser draw the same order (a random sort comparator need not)
  const palette = [YARN[0], YARN[2], YARN[3], YARN[4], YARN[1]]
  for (let k = palette.length - 1; k > 0; k--) {
    const j = Math.floor(r() * (k + 1))
    ;[palette[k], palette[j]] = [palette[j], palette[k]]
  }
  const bands: React.ReactElement[] = []
  let y = 0
  let i = 0
  while (y < rows) {
    const h = 1 + Math.floor(r() * 3)
    bands.push(<rect key={`b${i}`} x={0} y={y} width={cols} height={h} fill={palette[i % palette.length]} opacity={0.9} />)
    y += h
    i++
  }
  const motif: string[] = []
  const period = 6 + Math.floor(r() * 4)
  for (let x = 0; x < cols; x++)
    for (let yy = 0; yy < rows; yy++) {
      const m = (x % period) - period / 2
      const n = (yy % 7) - 3
      if (Math.abs(m) + Math.abs(n) === 2 && r() > 0.25) motif.push(`M${x} ${yy}h1v1h-1z`)
    }
  return (
    <svg viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden shapeRendering="crispEdges">
      {bands}
      <path d={motif.join('')} fill="#f6f1ea" opacity={0.85} />
      <rect width={cols} height={rows} fill="url(#kbshade)" />
      <defs>
        <linearGradient id="kbshade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a0a0b" stopOpacity="0.1" />
          <stop offset="1" stopColor="#0a0a0b" stopOpacity="0.75" />
        </linearGradient>
      </defs>
    </svg>
  )
}
