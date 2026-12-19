import { useEffect, useRef, useState } from 'react'
import { Box } from '@mui/material'

// The hero illustration: a minimal conceptual machine in axonometric line drawing. Four white volumes
// of different heights (a low intake slab, a cube, a long low channel and one tall rocket) stand
// apart on the floor, joined by an arched tube, a narrow walkway and two curved conduits; the tall
// piece is a small rocket on its pad. Beads run through the tubes, a block crosses the walkway, pieces
// slide along the channel's sunken slot and the rocket lifts off its pad and settles, all from one clock. The loop pauses off screen and is a still frame for reduced motion.

const S = 30 // px per world unit
const C30 = Math.cos(Math.PI / 6)
const LINE = 'rgba(var(--ink),0.82)'
const THIN = 'rgba(var(--ink),0.35)'
const FILL = 'var(--c-page)'
const SHADE_L = 'rgba(var(--ink),0.035)' // the +y face, half lit
const SHADE_R = 'rgba(var(--ink),0.075)' // the +x face, away from the light
const FLOOR_SHADOW = 'rgba(var(--ink),0.045)'

type V3 = [number, number, number]
type P2 = [number, number]
const iso = ([x, y, z]: V3): P2 => [(x - y) * C30 * S, ((x + y) * 0.5 - z) * S]
const f = (n: number) => n.toFixed(2)
const pts = (vs: V3[]) => vs.map((v) => iso(v).map(f).join(',')).join(' ')
const RX = 1.2247 * S // screen semi-axes of a unit circle lying flat
const RY = 0.7071 * S

const bez = (a: V3, b: V3, c: V3, d: V3, t: number): V3 => {
  const u = 1 - t
  return [0, 1, 2].map((i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]) as V3
}
const sample = (c: [V3, V3, V3, V3], n = 56) => Array.from({ length: n + 1 }, (_, i) => bez(...c, i / n))
const pathOf = (vs: V3[]) => 'M' + vs.map((v) => iso(v).map(f).join(' ')).join(' L')
// A point a share t of the way along a sampled curve.
const along = (vs: V3[], t: number): V3 => {
  const k = Math.min(vs.length - 1.0001, Math.max(0, t * (vs.length - 1)))
  const i = Math.floor(k)
  const r = k - i
  return [0, 1, 2].map((j) => vs[i][j] + (vs[i + 1][j] - vs[i][j]) * r) as V3
}

// ---------- primitives ----------

function Poly({ p, fill = FILL, stroke = LINE, width = 1 }: { p: V3[]; fill?: string; stroke?: string; width?: number }) {
  return <polygon points={pts(p)} fill={fill} stroke={stroke} strokeWidth={width} strokeLinejoin="round" />
}

function Line({ a, b, stroke = LINE, width = 1, dash }: { a: V3; b: V3; stroke?: string; width?: number; dash?: string }) {
  const [x1, y1] = iso(a)
  const [x2, y2] = iso(b)
  return <line x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeDasharray={dash} />
}

// A shaded face: the page colour first, then a soft grey wash, then the outline.
function Face({ p, shade }: { p: V3[]; shade?: string }) {
  return (
    <g>
      <Poly p={p} stroke="none" />
      {shade && <Poly p={p} fill={shade} stroke="none" />}
      <Poly p={p} fill="none" />
    </g>
  )
}

// An axis-aligned box standing at (x, y, z): its soft floor shadow, the +y and +x faces, then the top.
function Block({ at, size, shadow = true }: { at: V3; size: V3; shadow?: boolean }) {
  const [x, y, z] = at
  const [w, d, h] = size
  const k = 0.55 * (z + h) // the shadow falls away from the light, towards +x +y
  return (
    <g>
      {shadow && <Poly p={[[x + w, y, 0], [x + w + k, y + k * 0.5, 0], [x + w + k, y + d + k * 0.5, 0], [x + k, y + d + k * 0.5, 0], [x, y + d, 0], [x + w, y + d, 0]]} fill={FLOOR_SHADOW} stroke="none" />}
      <Face p={[[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]} shade={SHADE_L} />
      <Face p={[[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]} shade={SHADE_R} />
      <Face p={[[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]} />
    </g>
  )
}

// A flat ellipse on a horizontal plane.
function Disc({ c, r, fill = FILL, stroke = LINE, width = 1 }: { c: V3; r: number; fill?: string; stroke?: string; width?: number }) {
  const [x, y] = iso(c)
  return <ellipse cx={f(x)} cy={f(y)} rx={f(RX * r)} ry={f(RY * r)} fill={fill} stroke={stroke} strokeWidth={width} />
}

// A vertical cylinder from z0 to z1, its body washed a little darker towards the right.
function Cylinder({ cx, cy, r, z0, z1, id }: { cx: number; cy: number; r: number; z0: number; z1: number; id: string }) {
  const [bx, by] = iso([cx, cy, z0])
  const [tx, ty] = iso([cx, cy, z1])
  const rx = RX * r
  const ry = RY * r
  const body = `M${f(bx - rx)} ${f(by)} A${f(rx)} ${f(ry)} 0 0 0 ${f(bx + rx)} ${f(by)} L${f(tx + rx)} ${f(ty)} A${f(rx)} ${f(ry)} 0 0 0 ${f(tx - rx)} ${f(ty)} Z`
  return (
    <g>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="rgb(var(--ink))" stopOpacity="0.02" />
          <stop offset="0.55" stopColor="rgb(var(--ink))" stopOpacity="0.05" />
          <stop offset="1" stopColor="rgb(var(--ink))" stopOpacity="0.11" />
        </linearGradient>
      </defs>
      <path d={body} fill={FILL} stroke="none" />
      <path d={body} fill={`url(#${id})`} stroke={LINE} strokeLinejoin="round" />
      <ellipse cx={f(tx)} cy={f(ty)} rx={f(rx)} ry={f(ry)} fill={FILL} stroke={LINE} />
    </g>
  )
}

// A round tube drawn along a sampled curve: an outline, a white core and a faint centre line.
function Tube({ vs, w = 5 }: { vs: V3[]; w?: number }) {
  const d = pathOf(vs)
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={LINE} strokeWidth={w} />
      <path d={d} stroke={FILL} strokeWidth={w - 2} />
      <path d={d} stroke="rgba(var(--ink),0.08)" strokeWidth={(w - 2) * 0.35} transform="translate(0.6 0.9)" />
    </g>
  )
}

// A small ball, lit from the upper left.
function Bead({ at, r = 2.3 }: { at: V3; r?: number }) {
  const [x, y] = iso(at)
  return <circle cx={f(x)} cy={f(y)} r={r} fill="url(#cm-bead)" stroke={LINE} strokeWidth={0.8} />
}

// ---------- the rocket ----------

const ogive = (t: number) => Math.pow(Math.max(0, 1 - t), 0.6) // radius share at height share t

function NoseCone({ cx, cy, z0, r, h }: { cx: number; cy: number; z0: number; r: number; h: number }) {
  const side = (sign: number) => Array.from({ length: 25 }, (_, i) => {
    const t = i / 24
    const [x, y] = iso([cx, cy, z0 + t * h])
    return `${f(x + sign * RX * r * ogive(t))} ${f(y)}`
  })
  const [bx, by] = iso([cx, cy, z0])
  const d = `M${side(-1).join(' L')} L${side(1).reverse().join(' L')} A${f(RX * r)} ${f(RY * r)} 0 0 1 ${f(bx - RX * r)} ${f(by)} Z`
  return (
    <g>
      <path d={d} fill={FILL} stroke="none" />
      <path d={d} fill="url(#cm-rocket)" stroke={LINE} strokeLinejoin="round" />
    </g>
  )
}

// A thin fin in the vertical plane at angle a round the body.
function Fin({ cx, cy, r, z0, a }: { cx: number; cy: number; r: number; z0: number; a: number }) {
  const at = (d: number, z: number): V3 => [cx + d * Math.cos(a), cy + d * Math.sin(a), z]
  const p = [at(r, z0 + 1.5), at(r + 0.58, z0 + 0.3), at(r + 0.58, z0 - 0.12), at(r, z0 + 0.12)]
  return <Face p={p} shade={a === 0 ? SHADE_R : SHADE_L} />
}

// The front half of a flat circle: a band drawn round a cylinder.
const band = (cx: number, cy: number, z: number, r: number) => {
  const [x, y] = iso([cx, cy, z])
  return `M${f(x - RX * r)} ${f(y)} A${f(RX * r)} ${f(RY * r)} 0 0 0 ${f(x + RX * r)} ${f(y)}`
}

function Rocket({ cx, cy, lift }: { cx: number; cy: number; lift: number }) {
  const r = ROCKET.r
  const z0 = ROCKET.pad + 0.12 + lift
  const top = z0 + ROCKET.body
  const [px, py] = iso([cx + r * 0.7071, cy + r * 0.7071, z0 + 3.1])
  return (
    <g>
      <Disc c={[cx + 1.0, cy + 0.7, 0]} r={1.25} fill={FLOOR_SHADOW} stroke="none" />
      <Cylinder cx={cx} cy={cy} r={0.95} z0={0} z1={ROCKET.pad} id="cm-pad" />
      <Disc c={[cx, cy, ROCKET.pad]} r={0.62} fill="rgba(var(--ink),0.05)" stroke={THIN} />
      {/* Thin exhaust lines while it hovers */}
      <g opacity={Math.min(1, lift / 0.2)}>
        {[-0.22, 0, 0.22].map((o) => <Line key={o} a={[cx + o, cy - o, ROCKET.pad + 0.05]} b={[cx + o, cy - o, z0 - 0.06]} stroke={THIN} width={0.8} dash="2 3" />)}
      </g>
      <Fin cx={cx} cy={cy} r={r} z0={z0} a={(-3 * Math.PI) / 4} />
      <Cylinder cx={cx} cy={cy} r={r} z0={z0} z1={top} id="cm-body" />
      {[z0 + 0.45, top - 0.55].map((z) => <path key={z} d={band(cx, cy, z, r)} fill="none" stroke={THIN} />)}
      <circle cx={f(px)} cy={f(py)} r={5} fill={FILL} stroke={LINE} strokeWidth={0.9} />
      <circle cx={f(px)} cy={f(py)} r={2.8} fill="rgba(var(--ink),0.07)" stroke={THIN} strokeWidth={0.8} />
      <Fin cx={cx} cy={cy} r={r} z0={z0} a={0} />
      <Fin cx={cx} cy={cy} r={r} z0={z0} a={Math.PI / 2} />
      <NoseCone cx={cx} cy={cy} z0={top} r={r} h={1.7} />
    </g>
  )
}

// ---------- the clock ----------

const CYCLE = 7200 // ms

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
const smooth = (k: number) => k * k * (3 - 2 * k)
// Fades an item in at the start of its run and out at the end.
const fade = (t: number) => Math.min(1, t / 0.08, (1 - t) / 0.08)

// ---------- scene ----------

// The volumes
const SLAB = { at: [-7.2, -0.6, 0] as V3, size: [3.0, 3.0, 0.7] as V3 } // low intake, back left
const CUBE = { at: [-0.6, -0.8, 0] as V3, size: [2.6, 2.6, 2.6] as V3 } // the cube, centre
const BAR = { at: [1.6, 4.4, 0] as V3, size: [5.6, 1.2, 0.9] as V3 } // long low channel, front
const COL = { cx: 6.6, cy: -0.4, r: 0.48, h: 7.4 } // the rocket's axis, right
const ROCKET = { r: 0.48, pad: 0.42, body: 4.4 }
// The channel's sunken slot and its two hoppers
const SLOT = { x0: 2.7, x1: 6.1, depth: 0.24 }
const HOPPERS: V3[] = [[1.8, 4.6, 0.9], [6.35, 4.6, 0.9]]
const HOPPER: V3 = [0.7, 0.8, 0.5]

// The connections
const ARCH = sample([[-5.7, 0.9, 0.7], [-5.7, 0.9, 4.4], [0.7, 0.5, 5.4], [0.7, 0.5, 2.6]]) // slab → cube, over the top
const WALK = { y0: 0.05, y1: 0.75, z: 1.7, x0: 2.0, x1: COL.cx - 0.15 } // cube → rocket
const DROP = sample([[COL.cx, COL.cy + 0.95, 0.22], [COL.cx, 2.4, 0.22], [6.7, 3.6, 2.8], [6.7, 5.0, 1.4]]) // rocket pad → right hopper
const FEED = sample([[0.7, 1.8, 0.9], [0.7, 3.6, 0.9], [2.15, 4.0, 2.6], [2.15, 5.0, 1.4]]) // cube → left hopper

const VIEW = (() => {
  const corners: V3[] = [[-7.4, -0.8, 0], [-7.4, 2.6, 0], [-5.7, 0.9, 4.2], [7.4, 5.8, 0], [1.4, 5.8, 0], [COL.cx + 0.8, COL.cy, COL.h + 0.6], [COL.cx + 1.6, COL.cy + 1.4, 0], [0.7, 0.5, 5.2]]
  const xs = corners.map((c) => iso(c)[0])
  const ys = corners.map((c) => iso(c)[1])
  const pad = 14
  const minX = Math.min(...xs) - pad
  const minY = Math.min(...ys) - pad
  return { minX, minY, w: Math.max(...xs) + pad - minX, h: Math.max(...ys) + pad - minY }
})()

export function ConceptMachine() {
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
  const p = reduced ? 0.35 : (now % CYCLE) / CYCLE
  const loop = (offset: number, speed = 1) => (((p * speed + offset) % 1) + 1) % 1

  // Beads through the arch, three apart
  const archBeads = [0, 0.33, 0.66].map((o) => loop(o, 2))
  // Beads down the two conduits
  const dropBeads = [0, 0.5].map((o) => loop(o + 0.2, 2))
  const feedBeads = [0, 0.5].map((o) => loop(o, 2))
  // A block crossing the walkway
  const walkT = loop(0.1)
  const walkX = WALK.x0 + 0.2 + (WALK.x1 - WALK.x0 - 0.9) * smooth(walkT)
  // Pieces along the channel's groove
  const groove = [0, 0.33, 0.66].map((o) => loop(o))
  // The rocket lifts off its pad, hovers and settles back
  const lift = 0.55 * smooth(Math.min(1, Math.max(0, Math.sin(2 * Math.PI * p) * 1.4)))

  const [cxs, cys] = [COL.cx, COL.cy]
  const barTop = BAR.at[2] + BAR.size[2]
  const grooveY = BAR.at[1] + BAR.size[1] / 2
  const slotA = grooveY - 0.22
  const slotB = grooveY + 0.22

  return (
    <Box ref={ref} aria-hidden sx={{ width: '100%', maxWidth: { xs: 560, md: 'min(100%, calc((100svh - 300px) * 1.25))' }, mx: 'auto' }}>
      <svg viewBox={`${f(VIEW.minX)} ${f(VIEW.minY)} ${f(VIEW.w)} ${f(VIEW.h)}`} width="100%" style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          <linearGradient id="cm-rocket" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="rgb(var(--ink))" stopOpacity="0.02" />
            <stop offset="0.55" stopColor="rgb(var(--ink))" stopOpacity="0.05" />
            <stop offset="1" stopColor="rgb(var(--ink))" stopOpacity="0.11" />
          </linearGradient>
          <radialGradient id="cm-bead" cx="0.35" cy="0.35" r="0.75">
            <stop offset="0" stopColor="var(--c-page)" />
            <stop offset="1" stopColor="rgb(var(--ink))" stopOpacity="0.18" />
          </radialGradient>
        </defs>

        {/* Faint floor lines that tie the volumes to one plane */}
        <Line a={[-8.4, 2.9, 0]} b={[8.6, 2.9, 0]} stroke={THIN} width={0.6} dash="2 5" />
        <Line a={[3.9, -2.4, 0]} b={[3.9, 6.6, 0]} stroke={THIN} width={0.6} dash="2 5" />

        {/* Slab: the intake, with a round mouth on top */}
        <Block {...SLAB} />
        <Disc c={[-5.7, 0.9, 0.7]} r={0.62} fill="rgba(var(--ink),0.05)" />
        <Disc c={[-5.7, 0.9, 0.7]} r={0.38} fill={FILL} />

        {/* Cube, with a thin seam round it and a port on its right face */}
        <Block {...CUBE} />
        <Line a={[CUBE.at[0], CUBE.at[1] + CUBE.size[1], 1.55]} b={[CUBE.at[0] + CUBE.size[0], CUBE.at[1] + CUBE.size[1], 1.55]} stroke={THIN} width={0.8} />
        <Line a={[CUBE.at[0] + CUBE.size[0], CUBE.at[1], 1.55]} b={[CUBE.at[0] + CUBE.size[0], CUBE.at[1] + CUBE.size[1], 1.55]} stroke={THIN} width={0.8} />
        <Poly p={[[2.0, WALK.y0, WALK.z], [2.0, WALK.y1, WALK.z], [2.0, WALK.y1, WALK.z + 0.55], [2.0, WALK.y0, WALK.z + 0.55]]} fill="rgba(var(--ink),0.12)" />
        <Disc c={[0.7, 0.5, 2.6]} r={0.42} fill="rgba(var(--ink),0.05)" />

        {/* The arch from the slab into the cube's top */}
        <Tube vs={ARCH} w={6} />
        {archBeads.map((t, i) => <g key={i} opacity={fade(t)}><Bead at={along(ARCH, t)} /></g>)}
        <Disc c={[0.7, 0.5, 2.6]} r={0.2} />
        <Disc c={[-5.7, 0.9, 0.7]} r={0.2} />

        {/* Walkway from the cube to the rocket: a thin deck with a rail */}
        <Poly p={[[WALK.x0, WALK.y0, WALK.z], [WALK.x1, WALK.y0, WALK.z], [WALK.x1, WALK.y1, WALK.z], [WALK.x0, WALK.y1, WALK.z]]} />
        <Poly p={[[WALK.x0, WALK.y1, WALK.z - 0.08], [WALK.x1, WALK.y1, WALK.z - 0.08], [WALK.x1, WALK.y1, WALK.z], [WALK.x0, WALK.y1, WALK.z]]} fill={SHADE_L} />
        <Line a={[WALK.x0, WALK.y0, WALK.z + 0.45]} b={[WALK.x1, WALK.y0, WALK.z + 0.45]} width={0.8} />
        {[0, 1, 2, 3].map((i) => { const x = WALK.x0 + 0.3 + i * ((WALK.x1 - WALK.x0 - 0.6) / 3); return <Line key={i} a={[x, WALK.y0, WALK.z]} b={[x, WALK.y0, WALK.z + 0.45]} width={0.8} /> })}
        <g opacity={fade(walkT)}>
          <Block at={[walkX, WALK.y0 + 0.15, WALK.z]} size={[0.5, 0.4, 0.32]} shadow={false} />
        </g>

        {/* The rocket on its pad */}
        <Rocket cx={cxs} cy={cys} lift={lift} />

        {/* The channel in front: a sunken slot along its top, pieces riding in it, a hopper at each end */}
        <Block {...BAR} />
        <Poly p={[[SLOT.x0, slotA, barTop - SLOT.depth], [SLOT.x1, slotA, barTop - SLOT.depth], [SLOT.x1, slotB, barTop - SLOT.depth], [SLOT.x0, slotB, barTop - SLOT.depth]]} fill="rgba(var(--ink),0.09)" stroke={THIN} />
        <Face p={[[SLOT.x0, slotA, barTop - SLOT.depth], [SLOT.x1, slotA, barTop - SLOT.depth], [SLOT.x1, slotA, barTop], [SLOT.x0, slotA, barTop]]} shade="rgba(var(--ink),0.11)" />
        <Face p={[[SLOT.x0, slotA, barTop - SLOT.depth], [SLOT.x0, slotB, barTop - SLOT.depth], [SLOT.x0, slotB, barTop], [SLOT.x0, slotA, barTop]]} shade={SHADE_L} />
        {groove.map((t, i) => (
          <g key={i} opacity={fade(t)}>
            <Block at={[SLOT.x0 + 0.08 + (SLOT.x1 - SLOT.x0 - 0.5) * t, grooveY - 0.15, barTop - SLOT.depth]} size={[0.34, 0.3, 0.36]} shadow={false} />
          </g>
        ))}
        {/* The slot's near lip, redrawn over the pieces so they sit inside it */}
        <Face p={[[BAR.at[0], slotB, barTop], [BAR.at[0] + BAR.size[0], slotB, barTop], [BAR.at[0] + BAR.size[0], BAR.at[1] + BAR.size[1], barTop], [BAR.at[0], BAR.at[1] + BAR.size[1], barTop]]} />
        <Face p={[[BAR.at[0], BAR.at[1] + BAR.size[1], 0], [BAR.at[0] + BAR.size[0], BAR.at[1] + BAR.size[1], 0], [BAR.at[0] + BAR.size[0], BAR.at[1] + BAR.size[1], barTop], [BAR.at[0], BAR.at[1] + BAR.size[1], barTop]]} shade={SHADE_L} />
        {HOPPERS.map((h, i) => (
          <g key={i}>
            <Block at={h} size={HOPPER} shadow={false} />
            <Disc c={[h[0] + HOPPER[0] / 2, h[1] + HOPPER[1] / 2, h[2] + HOPPER[2]]} r={0.22} fill="rgba(var(--ink),0.08)" />
          </g>
        ))}

        {/* Conduits into the channel: one from the cube, one down from the cylinder */}
        <Poly p={[[0.4, 1.8, 0.6], [1.0, 1.8, 0.6], [1.0, 1.8, 1.2], [0.4, 1.8, 1.2]]} fill="rgba(var(--ink),0.06)" />
        <Tube vs={FEED} w={5} />
        {feedBeads.map((t, i) => <g key={i} opacity={fade(t)}><Bead at={along(FEED, t)} r={1.9} /></g>)}
        <Tube vs={DROP} w={5} />
        {dropBeads.map((t, i) => <g key={i} opacity={fade(t)}><Bead at={along(DROP, t)} r={1.9} /></g>)}
        {[FEED[FEED.length - 1], DROP[DROP.length - 1]].map((c, i) => <Disc key={i} c={c} r={0.13} />)}
        {(() => { const [x, y] = iso(DROP[0]); return <circle cx={f(x)} cy={f(y)} r={3.6} fill={FILL} stroke={LINE} strokeWidth={0.9} /> })()}
      </svg>
    </Box>
  )
}
