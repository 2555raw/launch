import { useEffect, useRef, useState } from 'react'
import { Box, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { fonts } from '../theme/tokens'

// The hero illustration: a ring of market modules in white line art on black, joined by short
// couplings and held to a central hub that carries the Assetria mark. The ring turns slowly.
// LAUNCH spins it up, lights the modules one by one and then opens the markets. The loop pauses
// off screen, and with reduced motion the ring stands still and LAUNCH opens the markets at once.

const N = 10
const W = 640
const H = 600
const CX = 320
const CY = 290
const R = 215
const TILT = 0.5 // vertical squash of the ring
const LINE = 'rgba(255,255,255,0.88)'
const SOFT = 'rgba(255,255,255,0.32)'
const FILL = '#070707'
const BLUE = '#2F5BFF'
const BLUE_DIM = '#1b2f8a'
const IDLE_SPEED = 0.09 // radians per second
const TOP_SPEED = 2.6
const LAUNCH_MS = 1700
const BASE_Y = CY + 46 // where the A stands

// The centre piece: the Assetria A as a machine, an extruded letter in line art on a two-step
// plinth, with blue light strips down its legs and across the bar that brighten on launch.
const A_OUT: [number, number][] = [[-112, 0], [-30, -255], [30, -255], [112, 0], [62, 0], [44, -62], [-44, -62], [-62, 0]]
const A_HOLE: [number, number][] = [[0, -192], [27, -106], [-27, -106]]
const EX = 26 // extrusion, screen offset of the back face
const EY = -16

function AMachine({ glow, run, t }: { glow: number; run: number; t: number }) {
  const f = (n: number) => n.toFixed(1)
  const at = (pts: [number, number][], dx = 0, dy = 0) => pts.map(([x, y]) => `${f(CX + x + dx)},${f(BASE_Y + y + dy)}`).join(' ')
  const path = (pts: [number, number][], dx = 0, dy = 0) => 'M ' + pts.map(([x, y]) => `${f(CX + x + dx)} ${f(BASE_Y + y + dy)}`).join(' L ') + ' Z'
  const strip = 0.35 + 0.65 * Math.max(run, 0.5 + 0.5 * Math.sin(t * 9))
  // Light strips: along each leg and across the bar
  const legs: [number, number, number, number][] = [[-86, -20, -44, -170], [86, -20, 44, -170], [-30, -84, 30, -84]]
  const cyl = (rx: number, y: number, h: number, key: string) => (
    <g key={key}>
      <path d={`M ${CX - rx} ${y} L ${CX - rx} ${y + h} A ${rx} ${rx * TILT} 0 0 0 ${CX + rx} ${y + h} L ${CX + rx} ${y}`} fill="#060606" stroke={LINE} strokeWidth={1.2} />
      <ellipse cx={CX} cy={y} rx={rx} ry={rx * TILT} fill="#0b0b0b" stroke={LINE} strokeWidth={1.2} />
    </g>
  )
  return (
    <g>
      {cyl(150, BASE_Y + 8, 26, 'p1')}
      <ellipse cx={CX} cy={BASE_Y + 8} rx={128} ry={128 * TILT} fill="none" stroke={SOFT} />
      {cyl(124, BASE_Y - 6, 14, 'p2')}
      <ellipse cx={CX} cy={BASE_Y - 6} rx={124} ry={124 * TILT} fill="url(#or-glow)" opacity={glow} />
      {/* back face, side edges, front face */}
      <path d={path(A_OUT, EX, EY) + ' ' + path(A_HOLE, EX, EY)} fill="#050505" fillRule="evenodd" stroke={LINE} strokeWidth={1.1} strokeLinejoin="round" />
      {[...A_OUT, ...A_HOLE].map(([x, y], i) => <line key={i} x1={f(CX + x)} y1={f(BASE_Y + y)} x2={f(CX + x + EX)} y2={f(BASE_Y + y + EY)} stroke={LINE} strokeWidth={1.1} />)}
      <path d={path(A_OUT) + ' ' + path(A_HOLE)} fill="#0a0a0a" fillRule="evenodd" stroke={LINE} strokeWidth={1.4} strokeLinejoin="round" />
      <polygon points={at([[-100, -8], [-26, -243], [26, -243], [100, -8]])} fill="none" stroke={SOFT} strokeWidth={0.8} />
      {legs.map(([x1, y1, x2, y2], i) => (
        <line key={i} x1={f(CX + x1)} y1={f(BASE_Y + y1)} x2={f(CX + x2)} y2={f(BASE_Y + y2)} stroke={BLUE} strokeWidth={5} strokeLinecap="round" opacity={strip} style={{ filter: `drop-shadow(0 0 ${f(3 + 7 * glow)}px ${BLUE})` }} />
      ))}
      {/* rivets on the bar */}
      {[-36, -12, 12, 36].map((x) => <circle key={x} cx={f(CX + x)} cy={f(BASE_Y - 70)} r={2} fill="none" stroke={SOFT} />)}
    </g>
  )
}

type Mod = { i: number; x: number; y: number; depth: number; side: number; scale: number }

function place(angle: number): Mod[] {
  return Array.from({ length: N }, (_, i) => {
    const a = angle + (i / N) * Math.PI * 2
    const depth = Math.sin(a) // 1 = nearest the viewer
    return { i, x: CX + R * Math.cos(a), y: CY + R * TILT * Math.sin(a), depth, side: Math.cos(a), scale: 0.78 + 0.26 * (depth + 1) / 2 }
  })
}

// One module: an oblique box with a panel grid on top, a vent on the front and a blue status bar.
function Module({ m, lit }: { m: Mod; lit: number }) {
  const s = 74 * m.scale
  const h = s * 0.72
  const dx = s * 0.32 * (m.side >= 0 ? 1 : -1)
  const dy = -s * 0.26
  const x0 = m.x - s / 2
  const y0 = m.y - h / 2
  const f = (n: number) => n.toFixed(1)
  const front = `${f(x0)},${f(y0)} ${f(x0 + s)},${f(y0)} ${f(x0 + s)},${f(y0 + h)} ${f(x0)},${f(y0 + h)}`
  const top = `${f(x0)},${f(y0)} ${f(x0 + dx)},${f(y0 + dy)} ${f(x0 + s + dx)},${f(y0 + dy)} ${f(x0 + s)},${f(y0)}`
  const ex = dx >= 0 ? x0 + s : x0
  const side = `${f(ex)},${f(y0)} ${f(ex + dx)},${f(y0 + dy)} ${f(ex + dx)},${f(y0 + h + dy)} ${f(ex)},${f(y0 + h)}`
  const fade = 0.45 + 0.55 * (m.depth + 1) / 2
  const bar = lit > 0 ? BLUE : BLUE_DIM
  // Panel grid on the top face
  const grid = [0.25, 0.5, 0.75].map((k) => {
    const ax = x0 + s * k
    return <line key={k} x1={f(ax)} y1={f(y0)} x2={f(ax + dx)} y2={f(y0 + dy)} stroke={SOFT} strokeWidth={0.7} />
  })
  return (
    <g opacity={fade}>
      <polygon points={side} fill="#050505" stroke={LINE} strokeWidth={1.1} strokeLinejoin="round" />
      <polygon points={top} fill="#0c0c0c" stroke={LINE} strokeWidth={1.1} strokeLinejoin="round" />
      {grid}
      <line x1={f(x0 + dx * 0.5)} y1={f(y0 + dy * 0.5)} x2={f(x0 + s + dx * 0.5)} y2={f(y0 + dy * 0.5)} stroke={SOFT} strokeWidth={0.7} />
      <polygon points={front} fill={FILL} stroke={LINE} strokeWidth={1.2} strokeLinejoin="round" />
      <rect x={f(x0 + s * 0.12)} y={f(y0 + h * 0.16)} width={f(s * 0.46)} height={f(h * 0.34)} fill="none" stroke={SOFT} strokeWidth={0.8} />
      {[0, 1, 2].map((k) => <line key={k} x1={f(x0 + s * 0.12)} y1={f(y0 + h * (0.62 + k * 0.1))} x2={f(x0 + s * 0.58)} y2={f(y0 + h * (0.62 + k * 0.1))} stroke={SOFT} strokeWidth={0.8} />)}
      <rect x={f(x0 + s * 0.7)} y={f(y0 + h * 0.16)} width={f(s * 0.16)} height={f(h * 0.68)} rx={1.5} fill={bar} stroke={lit > 0 ? '#9DB4FF' : 'none'} strokeWidth={0.6} style={{ filter: lit > 0 ? `drop-shadow(0 0 ${f(6 * lit)}px ${BLUE})` : undefined }} />
    </g>
  )
}

export function OrbitRing() {
  const navigate = useNavigate()
  const ref = useRef<HTMLDivElement>(null)
  const angle = useRef(0)
  const speed = useRef(IDLE_SPEED)
  const launchAt = useRef<number | null>(null)
  const runRef = useRef(0)
  const [frame, setFrame] = useState({ a: 0, run: 0 })
  const [phase, setPhase] = useState<'idle' | 'launching'>('idle')
  const [reduced] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    if (reduced) return
    let raf = 0
    let last = performance.now()
    let visible = true
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    if (ref.current) io.observe(ref.current)
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (visible || launchAt.current) {
        const target = launchAt.current ? TOP_SPEED : IDLE_SPEED
        speed.current += (target - speed.current) * Math.min(1, dt * (launchAt.current ? 2.2 : 1.5))
        angle.current += speed.current * dt
        runRef.current = launchAt.current ? Math.min(1, (now - launchAt.current) / (LAUNCH_MS * 0.8)) : 0
        setFrame({ a: angle.current, run: runRef.current })
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => { cancelAnimationFrame(raf); io.disconnect() }
  }, [reduced])

  const launch = () => {
    if (phase === 'launching') return
    if (reduced) { navigate('/assets'); return }
    launchAt.current = performance.now()
    setPhase('launching')
    window.setTimeout(() => navigate('/assets'), LAUNCH_MS)
  }

  // How far the launch sequence has run, 0 to 1; each module lights in turn.
  const run = frame.run
  const idlePulse = (i: number) => (Math.sin(frame.a * 6 + i * 1.3) > 0.82 ? 0.6 : 0)
  const mods = place(frame.a)
  const back = mods.filter((m) => m.depth < 0).sort((a, b) => a.depth - b.depth)
  const front = mods.filter((m) => m.depth >= 0).sort((a, b) => a.depth - b.depth)
  const litOf = (m: Mod) => (run > 0 ? (run * N > m.i ? 1 : 0) : idlePulse(m.i))
  const hubGlow = 0.25 + 0.75 * run

  const coupling = (a: Mod, b: Mod) => {
    const mx = (a.x + b.x) / 2
    const my = (a.y + b.y) / 2
    const op = 0.35 + 0.5 * ((a.depth + b.depth) / 2 + 1) / 2
    return (
      <g key={`c${a.i}`} opacity={op}>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={LINE} strokeWidth={9} strokeLinecap="round" />
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={FILL} strokeWidth={6.5} strokeLinecap="round" />
        <circle cx={mx} cy={my} r={5.5} fill={run > 0 ? BLUE : BLUE_DIM} stroke={LINE} strokeWidth={1} />
      </g>
    )
  }
  const pairs = mods.map((m) => [m, mods[(m.i + 1) % N]] as const)
  const backPairs = pairs.filter(([a, b]) => a.depth + b.depth < 0)
  const frontPairs = pairs.filter(([a, b]) => a.depth + b.depth >= 0)
  const spokes = mods.filter((m) => m.i % 2 === 0)

  return (
    <Box ref={ref} sx={{ position: 'relative', width: '100%', maxWidth: { xs: 520, md: 'min(100%, calc((100svh - 300px) * 1.05))' }, mx: 'auto' }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" aria-hidden style={{ display: 'block', overflow: 'visible', filter: 'drop-shadow(0 0 5px rgba(255,255,255,.12))' }}>
        <defs>
          <radialGradient id="or-glow">
            <stop offset="0" stopColor={BLUE} stopOpacity={0.55} />
            <stop offset="1" stopColor={BLUE} stopOpacity={0} />
          </radialGradient>
        </defs>
        <ellipse cx={CX} cy={CY} rx={R * 0.75} ry={R * 0.75 * TILT} fill="url(#or-glow)" opacity={hubGlow} />

        {/* Far half of the ring */}
        {backPairs.map(([a, b]) => coupling(a, b))}
        {spokes.filter((m) => m.depth < 0).map((m) => <line key={`s${m.i}`} x1={CX} y1={BASE_Y} x2={m.x} y2={m.y} stroke={SOFT} strokeWidth={2} />)}
        {back.map((m) => <Module key={m.i} m={m} lit={litOf(m)} />)}

        <AMachine glow={hubGlow} run={run} t={frame.a} />

        {/* Near half of the ring */}
        {spokes.filter((m) => m.depth >= 0).map((m) => <line key={`s${m.i}`} x1={CX} y1={BASE_Y} x2={m.x} y2={m.y} stroke={SOFT} strokeWidth={2} />)}
        {frontPairs.map(([a, b]) => coupling(a, b))}
        {front.map((m) => <Module key={m.i} m={m} lit={litOf(m)} />)}
      </svg>

      <Box sx={{ position: 'absolute', left: '50%', bottom: { xs: -4, md: 8 }, transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
        <Box
          component="button"
          type="button"
          onClick={launch}
          aria-label="Launch: open the markets"
          sx={{
            all: 'unset', cursor: 'pointer', px: 3.5, py: 1.4, borderRadius: '10px', fontFamily: fonts.sans, fontSize: 14, fontWeight: 600, letterSpacing: '0.16em', color: '#fff',
            background: `linear-gradient(180deg, #3d67ff, ${BLUE})`, border: '1px solid #9DB4FF',
            boxShadow: phase === 'launching' ? `0 0 34px ${BLUE}, inset 0 1px 0 rgba(255,255,255,.35)` : `0 0 18px rgba(47,91,255,.45), inset 0 1px 0 rgba(255,255,255,.35)`,
            transition: 'transform .15s, box-shadow .3s',
            '&:hover': { transform: 'translateY(-1px)', boxShadow: `0 0 28px ${BLUE}, inset 0 1px 0 rgba(255,255,255,.35)` },
            '&:active': { transform: 'translateY(1px)' },
            '&:focus-visible': { outline: '2px solid #fff', outlineOffset: 3 },
          }}
        >
          {phase === 'launching' ? 'LAUNCHING…' : 'LAUNCH'}
        </Box>
        <Typography component="span" sx={{ fontSize: 12, color: 'rgba(255,255,255,.55)', fontVariantNumeric: 'tabular-nums' }}>
          {phase === 'launching' ? 'Opening the markets…' : 'Ready when you are'}
        </Typography>
      </Box>
    </Box>
  )
}
