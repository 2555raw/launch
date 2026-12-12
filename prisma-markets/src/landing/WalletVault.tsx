import { useEffect, useRef, useState } from 'react'
import { Box } from '@mui/material'
import { t } from '../theme/tokens'

// Three isometric slabs in a column, joined by dotted guides: a wallet on top, a vault in the middle, the
// chain below. The wallet slab comes down into the vault; as it enters, the vault lights up in the site's
// blue and its padlock closes and turns green. Then the wallet reappears on top and the cycle repeats.

const C30 = Math.cos(Math.PI / 6)
const HALF = 62 // half the slab's side, in face units
const T = 20 // slab thickness on screen
const CYCLE = 6200
const LINE = 'rgba(255,255,255,.82)'
const DIM = 'rgba(255,255,255,.35)'
const BLUE = t.color.mark
const GREEN = '#4ADE80'

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const seg = (p: number, a: number, b: number) => (p <= a ? 0 : p >= b ? 1 : ease((p - a) / (b - a)))

// Top face corners in screen space for a slab centred at (0, 0).
const sx = HALF * C30 * 2
const sy = HALF
const TOP = `0,${-sy} ${sx},0 0,${sy} ${-sx},0`
const LEFT = `${-sx},0 0,${sy} 0,${sy + T} ${-sx},${T}`
const RIGHT = `0,${sy} ${sx},0 ${sx},${T} 0,${sy + T}`
// Maps the face's own flat (u, v) coordinates onto the slab's top face.
const FACE = `matrix(${C30} 0.5 ${-C30} 0.5 0 0)`

function Slab({ y, stroke = LINE, glow = 0, children }: { y: number; stroke?: string; glow?: number; children?: React.ReactNode }) {
  return (
    <g transform={`translate(0 ${y})`}>
      {glow > 0 && <polygon points={TOP} fill="none" stroke={BLUE} strokeWidth={8} opacity={0.35 * glow} style={{ filter: 'blur(6px)' }} />}
      <polygon points={LEFT} fill="#08080b" stroke={stroke} strokeWidth={1.1} strokeLinejoin="round" />
      <polygon points={RIGHT} fill="#050507" stroke={stroke} strokeWidth={1.1} strokeLinejoin="round" />
      <polygon points={TOP} fill="#0b0b0f" stroke={stroke} strokeWidth={1.2} strokeLinejoin="round" />
      {/* vents on the left side and a small panel on the right */}
      {Array.from({ length: 7 }, (_, i) => {
        const x = -sx + 16 + i * 6
        const y0 = (x + sx) * (sy / sx)
        return <line key={i} x1={x} y1={y0 + 5} x2={x} y2={y0 + T - 5} stroke={DIM} strokeWidth={1} />
      })}
      <polygon points={`${sx - 34},${(sx - (sx - 34)) * (sy / sx) + 6} ${sx - 12},${(sx - (sx - 12)) * (sy / sx) + 6} ${sx - 12},${(sx - (sx - 12)) * (sy / sx) + 11} ${sx - 34},${(sx - (sx - 34)) * (sy / sx) + 11}`} fill="none" stroke={DIM} strokeWidth={1} />
      {/* an inset rim and corner screws on the top face */}
      <g transform={FACE}>
        <rect x={-HALF + 9} y={-HALF + 9} width={(HALF - 9) * 2} height={(HALF - 9) * 2} rx={10} fill="none" stroke={stroke} strokeOpacity={0.45} strokeWidth={1} />
        {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => (
          <circle key={`${a}${b}`} cx={a * (HALF - 16)} cy={b * (HALF - 16)} r={1.6} fill={stroke} opacity={0.6} />
        ))}
        {children}
      </g>
    </g>
  )
}

// Icons are drawn flat around (0, 0) and laid on the face by FACE.
function WalletGlyph() {
  return (
    <g fill="none" stroke={LINE} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round">
      <rect x={-17} y={-12} width={34} height={25} rx={4} />
      <path d="M-17 -5 H11 a4 4 0 0 1 4 4" opacity={0.6} />
      <rect x={6} y={-2} width={11} height={8} rx={3} />
      <circle cx={10.5} cy={2} r={1.2} fill={LINE} />
    </g>
  )
}

function ChainGlyph() {
  return (
    <g fill="none" stroke={LINE} strokeWidth={2.2} strokeLinejoin="round">
      <rect x={-16} y={-16} width={14} height={14} rx={3} />
      <rect x={2} y={-16} width={14} height={14} rx={3} />
      <rect x={-16} y={2} width={14} height={14} rx={3} />
      <rect x={2} y={2} width={14} height={14} rx={3} opacity={0.5} />
    </g>
  )
}

function LockGlyph({ shut, color }: { shut: number; color: string }) {
  // The shackle rises and swings open while unlocked, and drops into the body as `shut` goes to 1.
  const lift = (1 - shut) * 7
  return (
    <g fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      <path d="M-7 -3 V-10 a7 7 0 0 1 14 0 V-3" transform={`translate(0 ${-lift}) rotate(${(1 - shut) * -18} -7 -3)`} />
      <rect x={-12} y={-3} width={24} height={19} rx={4} fill={color} fillOpacity={0.12 + 0.18 * shut} />
      <circle cx={0} cy={5} r={2} fill={color} stroke="none" />
      <path d="M0 7 V11" />
    </g>
  )
}

export function WalletVault() {
  const ref = useRef<HTMLDivElement>(null)
  const [now, setNow] = useState(0)
  const [run, setRun] = useState(false)
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setRun(e.isIntersecting), { threshold: 0.1 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!run || reduced) return
    let raf = 0
    const start = performance.now()
    const tick = (time: number) => {
      setNow(time - start)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [run, reduced])

  const p = reduced ? 0.6 : (now % CYCLE) / CYCLE
  const GAP = 150 // distance between slab centres at rest
  // The wallet comes down into the vault and fades as it enters; the padlock then closes. Later the wallet
  // fades back in at the top and the padlock opens again.
  const back = p >= 0.8
  const down = back ? 0 : seg(p, 0.08, 0.4)
  const walletOpacity = back ? seg(p, 0.84, 0.96) : 1 - seg(p, 0.3, 0.4)
  const shut = seg(p, 0.4, 0.5) - seg(p, 0.8, 0.86)
  const lockColor = shut > 0.5 ? GREEN : LINE
  const vaultStroke = shut > 0.02 ? `color-mix(in srgb, ${BLUE} ${Math.round(shut * 100)}%, ${LINE})` : LINE
  const yTop = -GAP + down * GAP
  const W = sx * 2 + 40
  const guides = [-sx, 0, sx]

  return (
    <Box ref={ref} aria-hidden sx={{ width: '100%', maxWidth: 300, mx: 'auto' }}>
      <svg viewBox={`${-W / 2} ${-GAP - sy - 20} ${W} ${GAP * 2 + sy * 2 + T + 40}`} width="100%" style={{ display: 'block', overflow: 'visible' }}>
        {/* dotted guides joining the corners of the column */}
        {guides.map((x) => {
          const y0 = x === 0 ? sy : 0
          return <line key={x} x1={x} y1={-GAP + y0 + T} x2={x} y2={GAP + y0} stroke="rgba(255,255,255,.22)" strokeWidth={1} strokeDasharray="2 4" />
        })}
        <Slab y={GAP}>
          <ChainGlyph />
        </Slab>
        <Slab y={0} stroke={vaultStroke} glow={shut}>
          <LockGlyph shut={shut} color={lockColor} />
        </Slab>
        <g opacity={walletOpacity}>
          <Slab y={yTop}>
            <WalletGlyph />
          </Slab>
        </g>
        {/* status chip under the column */}
        <g transform={`translate(0 ${GAP + sy + T + 26})`} opacity={0.4 + 0.6 * shut}>
          <text textAnchor="middle" fontSize={13} fontFamily="inherit" fill={shut > 0.5 ? GREEN : 'rgba(255,255,255,.6)'}>
            {shut > 0.5 ? 'Secured · signed in your wallet' : 'Connecting wallet…'}
          </text>
        </g>
      </svg>
    </Box>
  )
}
