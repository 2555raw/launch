import { useEffect, useRef, useState } from 'react'
import { Box } from '@mui/material'
import { MARK_PATH } from '../components/logoPath'

// The hero illustration: an isometric launch line drawn as thin white line art on black. A feed pad
// sends a belt into the central press, whose housing carries the Prisma mark in relief; a READY
// tile, a monitor and a blue LAUNCH key sit on the block in front; a second belt runs on to the
// launch tower, and two pipes curve round to the rocket's pad. Two parts move, from one clock:
// the mark sinks into its housing and rises again, and the rocket's nose cone is lifted on three
// rods and lowered again. The loop pauses off screen and is a still frame for reduced motion.

const S = 34 // px per world unit
const C30 = Math.cos(Math.PI / 6)
const FLOOR = -5

const LINE = 'rgba(255,255,255,0.86)'
const FILL = '#050505'
const BLUE = '#1346E7'
const BLUE_LIGHT = '#5A8AF5'

type V3 = [number, number, number]
type P2 = [number, number]
const iso = ([x, y, z]: V3): P2 => [(x - y) * C30 * S, ((x + y) * 0.5 - z) * S]
const pts = (vs: V3[]) => vs.map((v) => iso(v).map((n) => n.toFixed(2)).join(',')).join(' ')
const f = (n: number) => n.toFixed(2)
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
const RX = 1.2247 * S // screen semi-axes of a unit circle lying flat
const RY = 0.7071 * S

// ---------- primitives ----------

function Poly({ p, fill = FILL, stroke = LINE, width = 1 }: { p: V3[]; fill?: string; stroke?: string; width?: number }) {
  return <polygon points={pts(p)} fill={fill} stroke={stroke} strokeWidth={width} strokeLinejoin="round" />
}

function Line({ a, b, stroke = LINE, width = 1 }: { a: V3; b: V3; stroke?: string; width?: number }) {
  const [x1, y1] = iso(a)
  const [x2, y2] = iso(b)
  return <line x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} stroke={stroke} strokeWidth={width} strokeLinecap="round" />
}

// An axis-aligned box: the +y (left) and +x (right) faces, then the top.
function Box3({ at, size, top = FILL, left = FILL, right = FILL, stroke = LINE }: { at: V3; size: V3; top?: string; left?: string; right?: string; stroke?: string }) {
  const [x, y, z] = at
  const [w, d, h] = size
  return (
    <g>
      <Poly p={[[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]} fill={left} stroke={stroke} />
      <Poly p={[[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]} fill={right} stroke={stroke} />
      <Poly p={[[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]} fill={top} stroke={stroke} />
    </g>
  )
}

// A tall block whose side faces fade towards the floor, like a building cut by the frame.
function Column({ at, size }: { at: V3; size: V3 }) {
  const [x, y, z] = at
  const [w, d] = size
  return (
    <g>
      <Poly p={[[x, y + d, FLOOR], [x + w, y + d, FLOOR], [x + w, y + d, z], [x, y + d, z]]} fill="url(#lm-face-l)" stroke="url(#lm-edge)" />
      <Poly p={[[x + w, y, FLOOR], [x + w, y + d, FLOOR], [x + w, y + d, z], [x + w, y, z]]} fill="url(#lm-face-r)" stroke="url(#lm-edge)" />
      <Poly p={[[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]]} />
    </g>
  )
}

// A flat ribbed belt running along x.
function Belt({ x0, x1, y0, y1, z }: { x0: number; x1: number; y0: number; y1: number; z: number }) {
  const ribs: number[] = []
  for (let x = x0 + 0.16; x < x1 - 0.05; x += 0.2) ribs.push(x)
  return (
    <g>
      <Poly p={[[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]} />
      <Poly p={[[x0, y1, z - 0.12], [x1, y1, z - 0.12], [x1, y1, z], [x0, y1, z]]} />
      {ribs.map((x) => <Line key={x} a={[x, y0 + 0.04, z]} b={[x, y1 - 0.04, z]} stroke={LINE} width={0.9} />)}
    </g>
  )
}

// A vertical cylinder standing on the floor plane at (cx, cy), from z0 to z1.
function Cylinder({ cx, cy, r, z0, z1, fill = FILL, topFill = FILL }: { cx: number; cy: number; r: number; z0: number; z1: number; fill?: string; topFill?: string }) {
  const [bx, by] = iso([cx, cy, z0])
  const [tx, ty] = iso([cx, cy, z1])
  const rx = RX * r
  const ry = RY * r
  const body = `M${f(bx - rx)} ${f(by)} A${f(rx)} ${f(ry)} 0 0 0 ${f(bx + rx)} ${f(by)} L${f(tx + rx)} ${f(ty)} A${f(rx)} ${f(ry)} 0 0 0 ${f(tx - rx)} ${f(ty)} Z`
  return (
    <g>
      <path d={body} fill={fill} stroke={LINE} strokeLinejoin="round" />
      <ellipse cx={f(tx)} cy={f(ty)} rx={f(rx)} ry={f(ry)} fill={topFill} stroke={LINE} />
    </g>
  )
}

// The front half of a flat circle: a band drawn round a cylinder.
const band = (cx: number, cy: number, z: number, r: number) => {
  const [x, y] = iso([cx, cy, z])
  return `M${f(x - RX * r)} ${f(y)} A${f(RX * r)} ${f(RY * r)} 0 0 0 ${f(x + RX * r)} ${f(y)}`
}

// ---------- the Prisma mark as three extruded triangles ----------

const TRIS: P2[][] = MARK_PATH.split('Z').map((s) => s.trim()).filter(Boolean).map((s) => (s.match(/-?\d+(\.\d+)?/g) ?? []).map(Number).reduce<P2[]>((acc, n, i, arr) => (i % 2 ? acc : [...acc, [n, arr[i + 1]]]), []))

function Mark3D({ cx, cy, size, z0, z1 }: { cx: number; cy: number; size: number; z0: number; z1: number }) {
  const k = size / 100
  // Turned 45° so the mark reads upright on screen: the glyph's up points to -x -y.
  const w = (p: P2): [number, number] => { const u = (p[0] - 50) * k; const v = (p[1] - 50) * k; return [cx + (u + v) / Math.SQRT2, cy + (v - u) / Math.SQRT2] }
  const solids = TRIS.map((tri) => tri.map(w)).sort((a, b) => a.reduce((s, p) => s + p[0] + p[1], 0) - b.reduce((s, p) => s + p[0] + p[1], 0))
  return (
    <g>
      {solids.map((tri, i) => {
        const area = tri.reduce((s, p, j) => { const q = tri[(j + 1) % tri.length]; return s + p[0] * q[1] - q[0] * p[1] }, 0)
        const sides = tri.map((a, j) => {
          const b = tri[(j + 1) % tri.length]
          const nx = (b[1] - a[1]) * Math.sign(area)
          const ny = -(b[0] - a[0]) * Math.sign(area)
          return { a, b, visible: nx + ny > 0.0001 }
        })
        return (
          <g key={i}>
            {z1 - z0 > 0.004 && sides.filter((s) => s.visible).map((s, j) => <Poly key={j} p={[[s.a[0], s.a[1], z0], [s.b[0], s.b[1], z0], [s.b[0], s.b[1], z1], [s.a[0], s.a[1], z1]]} />)}
            <Poly p={tri.map(([x, y]) => [x, y, z1] as V3)} />
          </g>
        )
      })}
    </g>
  )
}

// ---------- the rocket's nose cone ----------

const ogive = (t: number) => Math.pow(Math.max(0, 1 - t), 0.62) // radius share at height share t

function NoseCone({ cx, cy, z0, r, h }: { cx: number; cy: number; z0: number; r: number; h: number }) {
  const side = (sign: number) => {
    const out: string[] = []
    for (let i = 0; i <= 24; i++) {
      const t = i / 24
      const [x, y] = iso([cx, cy, z0 + t * h])
      out.push(`${f(x + sign * RX * r * ogive(t))} ${f(y)}`)
    }
    return out
  }
  const left = side(-1)
  const right = side(1).reverse()
  const [bx, by] = iso([cx, cy, z0])
  const outline = `M${left.join(' L')} L${right.join(' L')} A${f(RX * r)} ${f(RY * r)} 0 0 1 ${f(bx - RX * r)} ${f(by)} Z`
  const bands = [0.14, 0.28, 0.42]
  return (
    <g>
      <path d={outline} fill={FILL} stroke={LINE} strokeLinejoin="round" />
      {bands.map((t) => <path key={t} d={band(cx, cy, z0 + t * h, r * ogive(t))} fill="none" stroke={LINE} />)}
    </g>
  )
}

// Text printed flat on a top face, running along +x.
function Label({ at, text, size }: { at: V3; text: string; size: number }) {
  const [x, y] = iso(at)
  return (
    <text transform={`translate(${f(x)} ${f(y)}) matrix(${f(C30)} 0.5 ${f(-C30)} 0.5 0 0)`} textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight={700} letterSpacing="0.06em" fill="#fff" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>
      {text}
    </text>
  )
}

// A lattice tower: four corner posts with X bracing on the two visible faces.
function Tower({ x, y, w, z0, z1 }: { x: number; y: number; w: number; z0: number; z1: number }) {
  const step = 1.05
  const lines: [V3, V3][] = []
  for (let z = z0; z < z1 - 0.01; z += step) {
    const zt = Math.min(z1, z + step)
    lines.push([[x, y + w, z], [x + w, y + w, zt]], [[x + w, y + w, z], [x, y + w, zt]], [[x, y + w, zt], [x + w, y + w, zt]]) // +y face
    lines.push([[x + w, y, z], [x + w, y + w, zt]], [[x + w, y + w, z], [x + w, y, zt]], [[x + w, y, zt], [x + w, y + w, zt]]) // +x face
  }
  return (
    <g>
      {[[x, y + w], [x + w, y + w], [x + w, y]].map(([px, py]) => <Line key={`${px}-${py}`} a={[px, py, z0]} b={[px, py, z1]} />)}
      <Line a={[x, y, z1]} b={[x + w, y, z1]} />
      <Line a={[x, y, z1]} b={[x, y + w, z1]} />
      {([[x, y + w], [x + w, y + w], [x + w, y]] as const).map(([px, py]) => <Line key={`apex-${px}-${py}`} a={[px, py, z1]} b={[x + w / 2, y + w / 2, z1 + 1.1]} />)}
      {lines.map(([a, b], i) => <Line key={i} a={a} b={b} width={0.8} />)}
    </g>
  )
}

// ---------- the clock ----------

const CYCLE = 5800 // ms
const R_DEPTH = 0.82 // share of the mark's relief that sinks
const TIP_LIFT = 0.42 // world units

// 0 → 1 → 0 over the cycle with eased moves and holds: down/up at a..b, hold, back at c..d.
const pulse = (p: number, a: number, b: number, c: number, d: number) => (p < a ? 0 : p < b ? ease((p - a) / (b - a)) : p < c ? 1 : p < d ? 1 - ease((p - c) / (d - c)) : 0)

function useClock(enabled: boolean) {
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (!enabled) return
    let raf = 0
    const start = performance.now()
    const tick = (time: number) => {
      setNow(time - start)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [enabled])
  return now
}

// ---------- scene ----------

const VIEW = (() => {
  const corners: V3[] = [[-7.6, 0.4, 0.4], [-7.6, 3.6, FLOOR], [3.6, 9.4, FLOOR], [13.2, 2.4, FLOOR], [13.6, 5.2, FLOOR], [11.1, 4.9, 8.8], [-7.6, 0.4, 0.4], [9.2, 3.7, 8.7]]
  const xs = corners.map((c) => iso(c)[0])
  const ys = corners.map((c) => iso(c)[1])
  const pad = 10
  const minX = Math.min(...xs) - pad
  const minY = Math.min(...ys) - pad
  return { minX, minY, w: Math.max(...xs) + pad - minX, h: Math.max(...ys) + pad - minY }
})()

export function LaunchMachine() {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    const el = ref.current
    if (!el) return () => mq.removeEventListener('change', onChange)
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.05 })
    io.observe(el)
    return () => {
      io.disconnect()
      mq.removeEventListener('change', onChange)
    }
  }, [])

  const now = useClock(visible && !reduced)
  const p = reduced ? 0 : (now % CYCLE) / CYCLE
  // The mark goes down, the nose follows a beat later; both hold, then come back the same way.
  const sink = pulse(p, 0.07, 0.36, 0.55, 0.84)
  const lift = pulse(p, 0.14, 0.43, 0.62, 0.91) * TIP_LIFT

  // Central press
  const H = 1.0 // top of the housing
  const RELIEF = 1.2
  const markTop = H + RELIEF * (1 - R_DEPTH * sink)

  // Rocket
  const RC: [number, number] = [11.1, 4.6]
  const BODY_R = 0.7
  const NECK_R = 0.52
  const BODY_TOP = 4.9
  const NECK_TOP = 5.9
  const coneZ = NECK_TOP + lift
  const rodAt = (a: number): V3 => [RC[0] + Math.cos(a) * NECK_R * 0.8, RC[1] + Math.sin(a) * NECK_R * 0.8, NECK_TOP]
  const rods = [Math.PI * 0.75, Math.PI * 0.25, -Math.PI * 0.25 + Math.PI * 0.5].map(rodAt)
  const [nx, ny] = iso([RC[0], RC[1], NECK_TOP])

  // Pipes from the front block round to the rocket's pad
  const pipe = (o: number) => {
    const a = iso([3.45, 5.1, -1.0 - o])
    const c1 = iso([3.6, 9.0 + o, -2.0 - o])
    const c2 = iso([8.0, 7.4 + o, -2.2])
    const b = iso([8.6, 4.4 + o * 0.5, -1.6 - o * 0.4])
    return `M${f(a[0])} ${f(a[1])} C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(b[0])} ${f(b[1])}`
  }

  // Monitor waveform on the front block
  const wave: V3[] = []
  for (let i = 0; i <= 10; i++) wave.push([1.15 + i * 0.165, 4.82 + (i % 2 ? -0.2 : 0.2) * (i % 3 === 0 ? 0.4 : 1), -0.09])

  return (
    <Box ref={ref} aria-hidden sx={{ width: '100%', maxWidth: 760, mx: 'auto', WebkitMaskImage: 'linear-gradient(to bottom, #000 55%, transparent 88%)', maskImage: 'linear-gradient(to bottom, #000 55%, transparent 88%)' }}>
      <svg viewBox={`${f(VIEW.minX)} ${f(VIEW.minY)} ${f(VIEW.w)} ${f(VIEW.h)}`} width="100%" style={{ display: 'block', overflow: 'visible', filter: 'drop-shadow(0 0 5px rgba(255,255,255,.14))' }}>
        <defs>
          <linearGradient id="lm-face-l" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#101010" />
            <stop offset="0.5" stopColor="#080808" />
            <stop offset="1" stopColor="#050505" />
          </linearGradient>
          <linearGradient id="lm-face-r" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0b0b0b" />
            <stop offset="1" stopColor="#050505" />
          </linearGradient>
          <linearGradient id="lm-edge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.8" />
            <stop offset="0.45" stopColor="#fff" stopOpacity="0.22" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Feed pad, back left */}
        <Column at={[-7.5, 0.5, 0.25]} size={[3, 3, 0]} />
        <Poly p={[[-7.0, 1.0, 0.25], [-5.0, 1.0, 0.25], [-5.0, 3.0, 0.25], [-7.0, 3.0, 0.25]]} />
        {([[-7.3, 0.7], [-4.7, 0.7], [-4.7, 3.3], [-7.3, 3.3]] as const).map(([x, y]) => { const [cx, cy] = iso([x, y, 0.25]); return <ellipse key={`${x}${y}`} cx={f(cx)} cy={f(cy)} rx={f(RX * 0.07)} ry={f(RY * 0.07)} fill="none" stroke={LINE} /> })}
        <Belt x0={-4.5} x1={0.4} y0={1.6} y1={2.4} z={0.25} />
        {(() => { const [x, y] = iso([-0.45, 2.0, 0.27]); return (
          <g>
            <ellipse cx={f(x)} cy={f(y)} rx={f(RX * 0.3)} ry={f(RY * 0.3)} fill={FILL} stroke={LINE} />
            <path d={`M${f(x - RX * 0.17)} ${f(y)} q${f(RX * 0.08)} ${f(-RY * 0.2)} ${f(RX * 0.17)} 0 t${f(RX * 0.17)} 0`} fill="none" stroke={LINE} strokeWidth={0.9} />
          </g>
        ) })()}

        {/* Central building, plinth, housing and the mark */}
        <Column at={[0, 0, 0]} size={[4.2, 4.2, 0]} />
        <Box3 at={[0.25, 0.25, 0]} size={[3.7, 3.7, 0.25]} />
        <Box3 at={[0.55, 0.55, 0.25]} size={[3.1, 3.1, H - 0.25]} />
        <Poly p={[[3.65, 1.7, 0.25], [3.65, 2.5, 0.25], [3.65, 2.5, 0.9], [3.65, 1.7, 0.9]]} />
        <Mark3D cx={2.1} cy={2.1} size={2.95} z0={H} z1={markTop} />

        {/* Out belt towards the tower */}
        <Belt x0={4.2} x1={9.6} y0={1.6} y1={2.4} z={0.25} />

        {/* Front block against the press building: READY tile and monitor; the LAUNCH key on its own column */}
        <Column at={[0, 4.2, -0.15]} size={[3.0, 1.2, 0]} />
        <Box3 at={[0.15, 4.35, -0.15]} size={[0.75, 0.9, 0.08]} top={BLUE} stroke={BLUE_LIGHT} />
        <Label at={[0.53, 4.8, -0.07]} text="READY" size={6.5} />
        <Poly p={[[0.27, 4.47, -0.07], [0.78, 4.47, -0.07], [0.78, 5.13, -0.07], [0.27, 5.13, -0.07]]} fill="none" stroke="rgba(255,255,255,.75)" width={0.8} />
        <Box3 at={[1.05, 4.4, -0.15]} size={[1.85, 0.85, 0.06]} />
        <polyline points={pts(wave)} fill="none" stroke={BLUE_LIGHT} strokeWidth={1} strokeLinejoin="round" />
        <Column at={[3.05, 4.25, -0.15]} size={[0.85, 0.85, 0]} />
        <Box3 at={[3.12, 4.32, -0.15]} size={[0.7, 0.7, 0.2]} top={BLUE} left="#0f37c4" right="#0b2fa8" stroke={BLUE_LIGHT} />
        <Label at={[3.47, 4.67, 0.05]} text="LAUNCH" size={5} />

        {/* Pipes */}
        {[0, 0.3].map((o) => (
          <g key={o}>
            <path d={pipe(o)} fill="none" stroke={LINE} strokeWidth={6} strokeLinecap="round" />
            <path d={pipe(o)} fill="none" stroke={FILL} strokeWidth={4} strokeLinecap="round" />
          </g>
        ))}

        {/* Tower and its arms */}
        <Tower x={8.6} y={3.2} w={1.0} z0={FLOOR} z1={7.6} />
        <Box3 at={[9.6, 3.95, 1.5]} size={[1.0, 0.3, 0.2]} />
        <Box3 at={[9.6, 3.95, 5.2]} size={[1.05, 0.3, 0.2]} />

        {/* Rocket: pad, body, boosters, neck, rods and the nose cone */}
        <Cylinder cx={RC[0]} cy={RC[1]} r={1.35} z0={FLOOR} z1={0} fill="url(#lm-face-l)" />
        <Cylinder cx={RC[0]} cy={RC[1]} r={BODY_R} z0={0} z1={BODY_TOP} />
        {[0.6, 1.0, 3.2, 3.6, 4.3].map((z) => <path key={z} d={band(RC[0], RC[1], z, BODY_R)} fill="none" stroke={LINE} />)}
        {[-0.3, 0, 0.3].map((o) => {
          const [x, y] = iso([RC[0] + o * 1.0 + 0.35, RC[1] - o * 1.0 + 0.35, 3.0])
          return <rect key={o} x={f(x - 4.5)} y={f(y - 8)} width="9" height="16" rx="3.2" fill={BLUE_LIGHT} stroke={LINE} strokeWidth={0.8} />
        })}
        {([[-0.62, 0.62], [0.62, 0.62]] as const).map(([dx, dy]) => (
          <g key={dx}>
            <Cylinder cx={RC[0] + dx + 0.18} cy={RC[1] + dy + 0.18} r={0.27} z0={0} z1={2.1} />
            <NoseCone cx={RC[0] + dx + 0.18} cy={RC[1] + dy + 0.18} z0={2.1} r={0.27} h={0.8} />
          </g>
        ))}
        <Cylinder cx={RC[0]} cy={RC[1]} r={NECK_R} z0={BODY_TOP} z1={NECK_TOP} />
        <g opacity={lift > 0.01 ? 1 : 0}>
          {rods.map((r, i) => <Line key={i} a={r} b={[r[0], r[1], r[2] + lift]} width={1} />)}
          <ellipse cx={f(nx)} cy={f(ny)} rx={f(RX * NECK_R)} ry={f(RY * NECK_R)} fill="none" stroke={LINE} />
        </g>
        <NoseCone cx={RC[0]} cy={RC[1]} z0={coneZ} r={NECK_R} h={2.6} />
      </svg>
    </Box>
  )
}
