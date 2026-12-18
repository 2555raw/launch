import { useEffect, useRef, useState } from 'react'
import { Box } from '@mui/material'
import { t } from '../theme/tokens'

// Three isometric blocks in a column, joined by dotted guides: a wallet on top, a vault in the middle, the
// chain below. The wallet block comes down and sits on the vault, the two stacked like hardware units;
// on contact both light up in the site's blue and a padlock closes on top and turns green. Then the
// wallet lifts back off and the cycle repeats.

const C30 = Math.cos(Math.PI / 6)
const H = 62 // half the block's side, in face units
const R = 14 // corner radius, in face units
const T = 34 // block thickness on screen
const CYCLE = 6400
const LINE = 'rgba(var(--ink),.82)'
const DIM = 'rgba(var(--ink),.38)'
const BLUE = t.color.mark
const GREEN = '#4ADE80'

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const seg = (p: number, a: number, b: number) => (p <= a ? 0 : p >= b ? 1 : ease((p - a) / (b - a)))
const f = (n: number) => n.toFixed(2)

// Face (u, v) to screen, for the top face of a block centred at (0, 0).
const px = (u: number, v: number): [number, number] => [(u - v) * C30, (u + v) * 0.5]
const FACE = `matrix(${C30} 0.5 ${-C30} 0.5 0 0)`
// Silhouette extremes of the rounded top face on screen.
const SIDE_X = C30 * (2 * (H - R) + R * Math.SQRT2)
const FRONT_Y = 0.5 * (2 * (H - R) + R * Math.SQRT2)
const BACK_Y = -FRONT_Y

// The front outline of the rounded top face, from its left extreme round the front corners to its right
// extreme. The side band is this outline swept down by T.
const FRONT: [number, number][] = (() => {
  const steps = 24
  const pts: [number, number][] = []
  const arc = (cu: number, cv: number, a0: number, a1: number) => {
    for (let i = 0; i <= steps; i++) {
      const a = a0 + ((a1 - a0) * i) / steps
      pts.push(px(cu + R * Math.cos(a), cv + R * Math.sin(a)))
    }
  }
  arc(-(H - R), H - R, (3 * Math.PI) / 4, Math.PI / 2)
  arc(H - R, H - R, Math.PI / 2, 0)
  arc(H - R, -(H - R), 0, -Math.PI / 4)
  return pts
})()
const outline = (dy: number) => FRONT.map(([x, y]) => `${f(x)},${f(y + dy)}`)
const SIDE_PATH = `M${outline(0).join(' L')} L${outline(T).reverse().join(' L')} Z`
const SEAM_PATH = `M${outline(T * 0.32).join(' L')}`

function Block({ y, stroke = LINE, glow = 0, children }: { y: number; stroke?: string; glow?: number; children?: React.ReactNode }) {
  const panelA = px(H, -H + R + 10)
  const panelB = px(H, -H + R + 40)
  return (
    <g transform={`translate(0 ${f(y)})`}>
      {glow > 0 && (
        <g transform={FACE} opacity={0.4 * glow}>
          <rect x={-H} y={-H} width={H * 2} height={H * 2} rx={R} fill="none" stroke={BLUE} strokeWidth={10} style={{ filter: 'blur(7px)' }} />
        </g>
      )}
      <path d={SIDE_PATH} fill="var(--c-page)" stroke={stroke} strokeWidth={1.1} strokeLinejoin="round" />
      <path d={SEAM_PATH} fill="none" stroke={stroke} strokeOpacity={0.35} strokeWidth={0.9} />
      {/* vents on the front-left face */}
      <g stroke={DIM} strokeWidth={1}>
        {Array.from({ length: 9 }, (_, i) => {
          const [x, yy] = px(-H + R + 8 + i * 4.2, H)
          return <line key={i} x1={f(x)} y1={f(yy + T * 0.45)} x2={f(x)} y2={f(yy + T * 0.85)} />
        })}
      </g>
      {/* a small panel on the front-right face */}
      <polygon points={`${f(panelA[0])},${f(panelA[1] + T * 0.5)} ${f(panelB[0])},${f(panelB[1] + T * 0.5)} ${f(panelB[0])},${f(panelB[1] + T * 0.72)} ${f(panelA[0])},${f(panelA[1] + T * 0.72)}`} fill="none" stroke={DIM} strokeWidth={1} />
      <g transform={FACE}>
        <rect x={-H} y={-H} width={H * 2} height={H * 2} rx={R} fill="var(--c-panel)" stroke={stroke} strokeWidth={1.3} />
        <rect x={-H + 7} y={-H + 7} width={(H - 7) * 2} height={(H - 7) * 2} rx={R - 4} fill="none" stroke={stroke} strokeOpacity={0.45} strokeWidth={1} />
        {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => (
          <circle key={`${a}${b}`} cx={a * (H - 14)} cy={b * (H - 14)} r={1.7} fill={stroke} opacity={0.6} />
        ))}
        {children}
      </g>
    </g>
  )
}

// Icons are drawn flat around (0, 0) and laid on the top face by FACE.
function WalletGlyph({ opacity = 1 }: { opacity?: number }) {
  return (
    <g fill="none" stroke={LINE} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" opacity={opacity}>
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

function LockGlyph({ shut, color, opacity = 1 }: { shut: number; color: string; opacity?: number }) {
  // The shackle sits raised and tilted open, and drops into the body as `shut` goes to 1.
  const lift = (1 - shut) * 7
  return (
    <g fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" opacity={opacity}>
      <path d="M-7 -3 V-10 a7 7 0 0 1 14 0 V-3" transform={`translate(0 ${f(-lift)}) rotate(${f((1 - shut) * -18)} -7 -3)`} />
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
  const GAP = 2 * FRONT_Y + T + 36 // distance between block centres at rest
  const down = seg(p, 0.08, 0.38) - seg(p, 0.8, 0.95)
  const yTop = -GAP + down * (GAP - T) // docked: the wallet's underside sits on the vault's top
  const shut = seg(p, 0.38, 0.5) - seg(p, 0.76, 0.84)
  // Once docked the wallet's own icon gives way to the padlock, shown on top of the stack.
  const lockIn = seg(p, 0.34, 0.42) - seg(p, 0.84, 0.9)
  const lockColor = shut > 0.5 ? GREEN : LINE
  const blueStroke = shut > 0.02 ? `color-mix(in srgb, ${BLUE} ${Math.round(shut * 100)}%, ${LINE})` : LINE

  const W = SIDE_X * 2 + 40
  const top = -GAP + BACK_Y - 16
  const bottom = GAP + FRONT_Y + T + 44

  return (
    <Box ref={ref} aria-hidden sx={{ width: '100%', maxWidth: 300, mx: 'auto' }}>
      <svg viewBox={`${f(-W / 2)} ${f(top)} ${f(W)} ${f(bottom - top)}`} width="100%" style={{ display: 'block', overflow: 'visible' }}>
        {/* dotted guides joining the corners of the column */}
        {[
          [-SIDE_X, 0],
          [0, FRONT_Y],
          [SIDE_X, 0],
        ].map(([x, y0]) => (
          <line key={x} x1={f(x)} y1={f(-GAP + y0 + T)} x2={f(x)} y2={f(GAP + y0)} stroke="rgba(var(--ink),.22)" strokeWidth={1} strokeDasharray="2 4" />
        ))}
        <Block y={GAP}>
          <ChainGlyph />
        </Block>
        <Block y={0} stroke={blueStroke} glow={shut * 0.6}>
          <LockGlyph shut={0} color={LINE} opacity={1 - lockIn} />
        </Block>
        <Block y={yTop} stroke={blueStroke} glow={shut}>
          <WalletGlyph opacity={1 - lockIn} />
          <LockGlyph shut={shut} color={lockColor} opacity={lockIn} />
        </Block>
        <text x={0} y={f(bottom - 12)} textAnchor="middle" fontSize={13} fontFamily="inherit" fill={shut > 0.5 ? GREEN : 'rgba(var(--ink),.55)'}>
          {shut > 0.5 ? 'Secured · signed in your wallet' : 'Connecting wallet…'}
        </text>
      </svg>
    </Box>
  )
}
