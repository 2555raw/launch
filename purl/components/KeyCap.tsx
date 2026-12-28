// The PURL keycap: the knit-star mark engraved on an orange keyboard key.
import { LOGO_PATH } from './LogoPath'

export function KeyCap({ size = 28, className = '', title, tone = 'orange' }: { size?: number; className?: string; title?: string; tone?: 'orange' | 'violet' }) {
  // identical gradients per tone, so a shared id is safe on the server and the client
  const id = `kc-${tone}`
  const c =
    tone === 'orange'
      ? { hi: '#ffc48a', top: '#f0913c', low: '#d3621f', side: '#a8401a', base: '#5b2410', ink: '#2a1108' }
      : { hi: '#e6d6ff', top: '#b388f6', low: '#8650e0', side: '#5d2fa8', base: '#2b1452', ink: '#170a2a' }
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.side} />
          <stop offset="1" stopColor={c.base} />
        </linearGradient>
        <linearGradient id={`${id}t`} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor={c.hi} />
          <stop offset="0.45" stopColor={c.top} />
          <stop offset="1" stopColor={c.low} />
        </linearGradient>
        <radialGradient id={`${id}g`} cx="0.3" cy="0.15" r="0.7">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* skirt of the key */}
      <rect x="3" y="5" width="58" height="56" rx="13" fill={`url(#${id}s)`} />
      <rect x="3" y="5" width="58" height="56" rx="13" fill="none" stroke="#000" strokeOpacity="0.35" />
      {/* dished top */}
      <rect x="9" y="6" width="46" height="44" rx="10" fill={`url(#${id}t)`} />
      <rect x="9" y="6" width="46" height="44" rx="10" fill={`url(#${id}g)`} />
      <rect x="9.5" y="6.5" width="45" height="43" rx="9.5" fill="none" stroke="#fff" strokeOpacity="0.35" />
      {/* engraved mark: a light lip under a dark cut */}
      <g transform="translate(13.85 9.85) scale(3.3)" shapeRendering="crispEdges">
        <path d={LOGO_PATH} fill="#fff" fillOpacity="0.35" transform="translate(0 0.22)" />
        <path d={LOGO_PATH} fill={c.ink} />
      </g>
    </svg>
  )
}
