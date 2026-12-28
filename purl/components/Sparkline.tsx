export function Sparkline({ points, up, width = 48, height = 18, className = '' }: { points: number[]; up: boolean; width?: number; height?: number; className?: string }) {
  const v = points.filter((p) => Number.isFinite(p) && p > 0)
  if (v.length < 2) return <span className={className} style={{ width, height }} />
  const min = Math.min(...v)
  const max = Math.max(...v)
  const span = max - min || max * 0.001 || 1
  const xs = v.map((_, i) => (i / (v.length - 1)) * width)
  const ys = v.map((p) => height - 2 - ((p - min) / span) * (height - 4))
  const d = xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${ys[i].toFixed(1)}`).join('')
  const color = up ? '#9b5cf0' : '#e5532b'
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden>
      <path d={`${d}L${width} ${height}L0 ${height}Z`} fill={color} opacity={0.18} />
      <path d={d} fill="none" stroke={color} strokeWidth={1.25} strokeLinejoin="round" />
    </svg>
  )
}
