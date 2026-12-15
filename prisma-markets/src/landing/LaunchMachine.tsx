import { useEffect, useRef, useState } from 'react'
import { Box } from '@mui/material'

// The hero illustration: an isometric launch line drawn as thin white line art on black. A feed pad
// sends a belt into the central press, whose housing carries the R in relief; a READY
// tile, a monitor and a blue LAUNCH key sit on the block in front; a second belt runs on to the
// launch tower, and two pipes curve round to the rocket's pad. Two parts move, from one clock:
// the R breathes, rising from its housing and sinking back, and the rocket's nose cone is lifted on three
// rods and lowered again. The loop pauses off screen and is a still frame for reduced motion.

const S = 34 // px per world unit
const C30 = Math.cos(Math.PI / 6)
const FLOOR = -5

const LINE = 'rgba(var(--ink),0.86)'
const FILL = 'var(--c-page)'
const HOLE = 'rgba(0,0,0,0.55)' // the dark inside of an opening
// The keys on the front block, in the reference's own blues: an indigo READY tile, a vivid LAUNCH key.
const READY = '#2A3594'
const READY_EDGE = '#A9B3FF'
const LAUNCH = '#2F5BFF'
const LAUNCH_EDGE = '#9DB4FF'
const WAVE = '#4C6BFF'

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

// ---------- the R on the press ----------

// The R is the press's own relief: a solid, squared letter standing on the housing. It is drawn upright
// for the viewer (u to the right on screen, v down the screen) and turned into the world, where those two
// directions are the plate's diagonals. A stem on the left, a squared bowl with rounded outer corners and
// a counter cut through it, and a leg running from the bowl down to the right.
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n: number): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as P2 })
const R_GLYPH: P2[] = [
  [-0.75, -1.05], [0.3, -1.05], ...arc(0.3, -0.6, 0.45, -90, 0, 8), [0.75, -0.25], ...arc(0.3, -0.25, 0.45, 0, 90, 8),
  [0.25, 0.2], [0.8, 1.05], [0.33, 1.05], [-0.2, 0.2], [-0.3, 0.2], [-0.3, 1.05], [-0.75, 1.05],
]
const R_COUNTER: P2[] = [[-0.3, -0.62], [0.2, -0.62], ...arc(0.2, -0.41, 0.21, -90, 90, 8), [-0.3, -0.2]]
// Mirrored left to right (u → -u): the R faces the other way, its bowl and leg on the left.
const toWorld = ([u0, v]: P2): P2 => { const u = -u0; return [(0.95 * (u + v)) / Math.SQRT2, (0.95 * (v - u)) / Math.SQRT2] }
const R_OUTLINE = R_GLYPH.map(toWorld)
const R_HOLE = R_COUNTER.map(toWorld)

// One extruded piece with optional holes: walls facing the viewer back to front, then the top. Curved
// walls read as one smooth surface: seams between arc steps are hidden and vertical edges are drawn only
// at real corners and at the silhouette.
function Solid({ ring: raw, holes = [], cx, cy, z0, z1, tangents }: { ring: P2[]; holes?: P2[][]; cx: number; cy: number; z0: number; z1: number; tangents?: boolean }) {
  const place = (r: P2[]) => r.map(([x, y]) => [cx + x, cy + y] as P2)
  const area = (r: P2[]) => r.reduce((s, p, j) => { const q = r[(j + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1] }, 0)
  const outer = place(raw)
  const so = Math.sign(area(outer))
  // Holes wind the other way, so every wall's outward normal points away from the solid.
  const rings = [outer, ...holes.map(place).map((h) => (Math.sign(area(h)) === so ? [...h].reverse() : h))]
  type Wall = { a: P2; b: P2; ea: boolean; eb: boolean; depth: number }
  const walls: Wall[] = []
  for (const ring of rings) {
    const n = ring.length
    const dir = (j: number) => { const p = ring[j]; const q = ring[(j + 1) % n]; return [q[0] - p[0], q[1] - p[1]] }
    const vis = (j: number) => { const [dx, dy] = dir(j); return (dy - dx) * so > 0.0001 }
    const edge = (j: number) => {
      const i = (j - 1 + n) % n
      if (vis(i) !== vis(j)) return true
      const [ax, ay] = dir(i)
      const [bx, by] = dir(j)
      const la = Math.hypot(ax, ay)
      const lb = Math.hypot(bx, by)
      // With tangents on, a rounded corner shows its two seam lines, where the flat side meets the curve.
      if (tangents && Math.max(la, lb) > 3 * Math.min(la, lb)) return true
      return (ax * bx + ay * by) / (la * lb || 1) < 0.9
    }
    ring.forEach((p, j) => {
      const q = ring[(j + 1) % n]
      if (vis(j)) walls.push({ a: p, b: q, ea: edge(j), eb: edge((j + 1) % n), depth: p[0] + p[1] + q[0] + q[1] })
    })
  }
  walls.sort((x, y) => x.depth - y.depth)
  const top = (r: P2[]) => 'M' + r.map((p) => { const [x, y] = iso([p[0], p[1], z1]); return `${f(x)} ${f(y)}` }).join(' L') + 'Z'
  return (
    <g>
      {z1 - z0 > 0.004 && walls.map((s, i) => (
        <g key={i}>
          <Poly p={[[s.a[0], s.a[1], z0], [s.b[0], s.b[1], z0], [s.b[0], s.b[1], z1], [s.a[0], s.a[1], z1]]} stroke={FILL} width={0.8} />
          <Line a={[s.a[0], s.a[1], z0]} b={[s.b[0], s.b[1], z0]} />
          {s.ea && <Line a={[s.a[0], s.a[1], z0]} b={[s.a[0], s.a[1], z1]} />}
          {s.eb && <Line a={[s.b[0], s.b[1], z0]} b={[s.b[0], s.b[1], z1]} />}
        </g>
      ))}
      <path d={rings.map(top).join(' ')} fillRule="evenodd" fill={FILL} stroke={LINE} strokeWidth={1} strokeLinejoin="round" />
    </g>
  )
}

// A square with rounded corners, centred on the origin: the press housing's footprint.
const roundedSquare = (half: number, r: number): P2[] => [
  ...arc(half - r, -half + r, r, -90, 0, 6),
  ...arc(half - r, half - r, r, 0, 90, 6),
  ...arc(-half + r, half - r, r, 90, 180, 6),
  ...arc(-half + r, -half + r, r, 180, 270, 6),
]
const HOUSING = roundedSquare(1.35, 0.2)

function PressR({ cx, cy, z0, z1 }: { cx: number; cy: number; z0: number; z1: number }) {
  return <Solid ring={R_OUTLINE} holes={[R_HOLE]} cx={cx} cy={cy} z0={z0} z1={z1} />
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
function Label({ at, text, size, rise = false }: { at: V3; text: string; size: number; rise?: boolean }) {
  const [x, y] = iso(at)
  // rise: the text runs along -y (rising to the right) instead of +x.
  const m = rise ? `${f(C30)} -0.5 ${f(C30)} 0.5` : `${f(C30)} 0.5 ${f(-C30)} 0.5`
  return (
    <text transform={`translate(${f(x)} ${f(y)}) matrix(${m} 0 0)`} textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight={700} letterSpacing="0.06em" fill="#fff" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>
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
const R_RELIEF = 0.46 // the R's resting height above the housing, world units
const R_SWING = 0.2 // how far it rises and sinks either side of rest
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
  const corners: V3[] = [[-6.3, 1.3, 0.45], [-6.3, 3.7, FLOOR], [2.3, 6.2, FLOOR], [12.3, 4.3, FLOOR], [12.3, 6.4, FLOOR], [11.2, 5.4, 8.6], [9.4, 4.3, 8.5]]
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
  // The nose cone lifts on its rods, holds, and comes back down.
  const lift = pulse(p, 0.14, 0.43, 0.62, 0.91) * TIP_LIFT

  // Central press
  const H = 1.35 // top of the housing
  // The R breathes: one slow rise and fall per cycle (a cosine, so it eases at both ends), a soft
  // second harmonic that makes the rise a little quicker than the fall, and a slow drift on a period
  // that is not a multiple of the cycle, so no two breaths are quite the same.
  const breath = (q: number) => (Math.cos(2 * Math.PI * q) + 0.14 * Math.sin(4 * Math.PI * q + 0.9) + 0.07 * Math.sin((2 * Math.PI * now) / (CYCLE * 3.7))) / 1.21
  const rTop = (lag: number) => H + R_RELIEF + R_SWING * breath(p - lag)

  // Rocket
  const RC: [number, number] = [11.2, 5.4]
  const BODY_R = 0.56
  const NECK_R = 0.42
  const BODY_TOP = 4.9
  const NECK_TOP = 5.9
  const coneZ = NECK_TOP + lift
  const rodAt = (a: number): V3 => [RC[0] + Math.cos(a) * NECK_R * 0.8, RC[1] + Math.sin(a) * NECK_R * 0.8, NECK_TOP]
  const rods = [Math.PI * 0.75, Math.PI * 0.25, -Math.PI * 0.25 + Math.PI * 0.5].map(rodAt)
  const [nx, ny] = iso([RC[0], RC[1], NECK_TOP])

  // Pipes from the front block round to the rocket's pad
  const pipe = (o: number) => {
    const a = iso([2.75 + o * 0.25, 5.87, -0.75 - o])
    const c1 = iso([3.3, 7.2 + o, -3.1 - o])
    const c2 = iso([8.6, 8.4 + o, -2.6 - o])
    const b = iso([10.52, 6.08, -0.45 - o * 1.4]) // the pad's left edge, where the cables plug in
    return `M${f(a[0])} ${f(a[1])} C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(b[0])} ${f(b[1])}`
  }

  // Monitor waveform on the front block: the heartbeat trace scrolls across the screen, and its height
  // swells and fades like a voice note.
  // A heartbeat trace: flat, a small bump, a tall spike, a dip, flat again.
  const BEAT = [0, 0, 0.04, -0.04, 0, 0.22, -0.2, 0.12, 0, 0, 0.05, -0.05, 0, 0.2, -0.18, 0.06, 0, 0]
  const sec = reduced ? 0 : now / 1000
  const POINTS = 35
  const wave: V3[] = Array.from({ length: POINTS }, (_, i) => {
    const f = (((i / (POINTS - 1)) * (BEAT.length - 1) + sec * 9) % BEAT.length + BEAT.length) % BEAT.length
    const k = Math.floor(f)
    const d = BEAT[k] + (BEAT[(k + 1) % BEAT.length] - BEAT[k]) * (f - k)
    const level = reduced ? 1 : 0.55 + 0.45 * Math.abs(Math.sin(sec * 3.2 + i * 0.25))
    return [1.0 + (i / (POINTS - 1)) * 0.986, 5.55 - d * level, -0.05]
  })

  return (
    <Box ref={ref} aria-hidden sx={{ width: '100%', maxWidth: { xs: 560, md: 'min(100%, calc((100svh - 360px) * 1.12))' }, mx: 'auto', WebkitMaskImage: 'linear-gradient(to bottom, #000 55%, transparent 88%)', maskImage: 'linear-gradient(to bottom, #000 55%, transparent 88%)' }}>
      <svg viewBox={`${f(VIEW.minX)} ${f(VIEW.minY)} ${f(VIEW.w)} ${f(VIEW.h)}`} width="100%" style={{ display: 'block', overflow: 'visible', filter: 'drop-shadow(0 0 5px rgba(var(--ink),.14))' }}>
        <defs>
          <linearGradient id="lm-face-l" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#101010" />
            <stop offset="0.5" stopColor="var(--c-panel)" />
            <stop offset="1" stopColor="var(--c-page)" />
          </linearGradient>
          <linearGradient id="lm-face-r" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--c-panel)" />
            <stop offset="1" stopColor="var(--c-page)" />
          </linearGradient>
          <linearGradient id="lm-edge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.8" />
            <stop offset="0.45" stopColor="#fff" stopOpacity="0.22" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Feed pad, back left */}
        <Column at={[-6.2, 1.4, 0.35]} size={[2.2, 2.2, 0]} />
        <Poly p={[[-5.85, 1.75, 0.35], [-4.35, 1.75, 0.35], [-4.35, 3.25, 0.35], [-5.85, 3.25, 0.35]]} />
        {([[-6.05, 1.55], [-4.15, 1.55], [-4.15, 3.45], [-6.05, 3.45]] as const).map(([x, y]) => { const [cx, cy] = iso([x, y, 0.35]); return <ellipse key={`${x}${y}`} cx={f(cx)} cy={f(cy)} rx={f(RX * 0.06)} ry={f(RY * 0.06)} fill="none" stroke={LINE} /> })}
        <Belt x0={-4.0} x1={0.75} y0={2.15} y1={2.85} z={0.3} />

        {/* Central building, plinth, housing and the mark */}
        <Column at={[0, 0, 0]} size={[5, 5, 0]} />
        <Box3 at={[0.7, 0.7, 0]} size={[3.6, 3.6, 0.3]} />
        <Solid ring={HOUSING} cx={2.5} cy={2.5} z0={0.3} z1={H} tangents />
        {/* The opening in the housing's right wall where the belt leaves: a dark recess, its near jamb seen through it */}
        <clipPath id="lm-door"><polygon points={pts([[3.85, 2.15, 0.3], [3.85, 2.85, 0.3], [3.85, 2.85, 0.82], [3.85, 2.15, 0.82]])} /></clipPath>
        <Poly p={[[3.85, 2.15, 0.3], [3.85, 2.85, 0.3], [3.85, 2.85, 0.82], [3.85, 2.15, 0.82]]} fill={HOLE} />
        <g clipPath="url(#lm-door)">
          <Poly p={[[3.85, 2.15, 0.3], [3.45, 2.15, 0.3], [3.45, 2.15, 0.82], [3.85, 2.15, 0.82]]} fill="rgba(var(--ink),0.06)" stroke="rgba(var(--ink),0.4)" width={0.8} />
        </g>
        <Poly p={[[3.85, 2.15, 0.3], [3.85, 2.85, 0.3], [3.85, 2.85, 0.82], [3.85, 2.15, 0.82]]} fill="none" />
        <PressR cx={2.5} cy={2.5} z0={H} z1={rTop(0)} />

        {/* Out belt towards the tower */}
        <Belt x0={3.85} x1={9.4} y0={2.15} y1={2.85} z={0.3} />

        {/* Front block against the press building: READY tile and monitor; the LAUNCH key on its own column */}
        <Column at={[0, 5.0, -0.1]} size={[2.25, 1.1, 0]} />
        <Box3 at={[0.1, 5.12, -0.1]} size={[0.62, 0.86, 0.07]} top={READY} left="#1d2670" right="#18205e" stroke={READY_EDGE} />
        <Label at={[0.41, 5.55, -0.03]} text="READY" size={5.6} rise />
        <Poly p={[[0.18, 5.2, -0.03], [0.64, 5.2, -0.03], [0.64, 5.9, -0.03], [0.18, 5.9, -0.03]]} fill="none" stroke={READY_EDGE} width={0.7} />
        <Box3 at={[0.82, 5.14, -0.1]} size={[1.35, 0.82, 0.05]} />
        <Poly p={[[0.92, 5.24, -0.05], [2.07, 5.24, -0.05], [2.07, 5.86, -0.05], [0.92, 5.86, -0.05]]} fill="var(--c-page)" stroke="rgba(var(--ink),.8)" width={0.8} />
        <polyline points={pts(wave)} fill="none" stroke={WAVE} strokeWidth={0.9} strokeLinejoin="round" />
        <Column at={[2.3, 5.05, -0.1]} size={[0.82, 0.82, 0]} />
        <Line a={[1.95, 6.1, -0.1]} b={[1.95, 6.1, -3.2]} stroke="rgba(var(--ink),.28)" width={0.8} />
        <Box3 at={[2.36, 5.11, -0.1]} size={[0.7, 0.7, 0.18]} top={LAUNCH} left="#2448d6" right="#1d3cb8" stroke={LAUNCH_EDGE} />
        <Label at={[2.71, 5.46, 0.08]} text="LAUNCH" size={4.6} />


        {/* Tower and its arms */}
        <Tower x={8.9} y={3.75} w={1.05} z0={FLOOR} z1={7.4} />
        <Box3 at={[9.95, 4.55, 1.5]} size={[0.75, 0.25, 0.18]} />
        <Box3 at={[9.95, 4.55, 4.9]} size={[0.75, 0.25, 0.18]} />

        {/* Cables, in front of the tower, plugged into the rocket's pad */}
        {[0, 0.22].map((o) => (
          <g key={o}>
            <path d={pipe(o)} fill="none" stroke={LINE} strokeWidth={4} strokeLinecap="round" />
            <path d={pipe(o)} fill="none" stroke={FILL} strokeWidth={2.4} strokeLinecap="round" />
          </g>
        ))}
        {[0, 0.22].map((o) => { const [x, y] = iso([10.52, 6.08, -0.45 - o * 1.4]); return <ellipse key={o} cx={f(x)} cy={f(y)} rx="3.2" ry="2.2" fill={FILL} stroke={LINE} strokeWidth={0.9} /> })}

        {/* Rocket: pad, body, boosters, neck, rods and the nose cone */}
        <Cylinder cx={RC[0]} cy={RC[1]} r={0.98} z0={FLOOR} z1={0} fill="url(#lm-face-l)" />
        <Cylinder cx={RC[0]} cy={RC[1]} r={BODY_R} z0={0} z1={BODY_TOP} />
        {[0.6, 1.0, 3.2, 3.6, 4.3].map((z) => <path key={z} d={band(RC[0], RC[1], z, BODY_R)} fill="none" stroke={LINE} />)}
        {([[-0.5, 0.5], [0.5, 0.5]] as const).map(([dx, dy]) => (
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
