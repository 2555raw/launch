import { useEffect, useRef, useState } from 'react'
import { Box } from '@mui/material'
import { MARK_PATH } from '../components/logoPath'

// An isometric stamping line, drawn as thin white line art on black and animated in SVG.
// Blank blocks appear at the start of a ribbed conveyor and step forward one slot per cycle. When
// a block stops under the press, the ram (carrying the big mark) comes down, and the block leaves
// with a small copy of the mark on its top face; the newest one is lit in the brand blue. Frames
// are derived from the clock alone; the loop pauses off screen and honours reduced motion.

const S = 44 // px per world unit
const C30 = Math.cos(Math.PI / 6)
const SP = 2.15 // distance between belt slots
const N = 5 // slots on the belt
const P = 2 // slot under the press
const CUBE = 1.05
const BELT_W = 0.8 // half width of the conveyor
const PX = P * SP
const CYCLE = 2600 // ms per step
const FLOOR = -5.5 // where columns end; the bottom of the drawing fades out before it

const MOVE_END = 0.38
const DOWN_START = 0.42
const HIT = 0.6
const UP_START = 0.68
const UP_END = 0.94

const LINE = 'rgba(var(--ink),0.82)'
const LINE_MID = 'rgba(var(--ink),0.5)'
const LINE_SOFT = 'rgba(var(--ink),0.26)'
const FILL = 'var(--c-page)'
const BLUE = '#1346E7'
const BLUE_LIGHT = '#5A8AF5'

type V3 = [number, number, number]
const iso = ([x, y, z]: V3): [number, number] => [(x - y) * C30 * S, ((x + y) * 0.5 - z) * S]
const pts = (vs: V3[]) => vs.map((v) => iso(v).map((n) => n.toFixed(2)).join(',')).join(' ')
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
const clamp = (k: number) => Math.min(1, Math.max(0, k))

// The three visible faces (+z top, +y left, +x right) of an axis-aligned box, as line art.
function Box3({ at, size, fills = [FILL, FILL, FILL], stroke = LINE, strokeWidth = 1 }: { at: V3; size: V3; fills?: [string, string, string]; stroke?: string; strokeWidth?: number }) {
  const [x, y, z] = at
  const [w, d, h] = size
  const top: V3[] = [[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]
  const left: V3[] = [[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]
  const right: V3[] = [[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]
  return (
    <g strokeLinejoin="round" strokeWidth={strokeWidth} stroke={stroke}>
      <polygon points={pts(left)} fill={fills[1]} />
      <polygon points={pts(right)} fill={fills[2]} />
      <polygon points={pts(top)} fill={fills[0]} />
    </g>
  )
}

// A line from a to b in world space.
function Line({ a, b, stroke = LINE_SOFT, width = 1 }: { a: V3; b: V3; stroke?: string; width?: number }) {
  const [x1, y1] = iso(a)
  const [x2, y2] = iso(b)
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={width} />
}

// The mark laid flat on a top face, and standing upright on a +y face.
const topMatrix = (x: number, y: number, z: number, size: number) => {
  const k = size / 100
  const [e, f] = iso([x, y, z])
  return `matrix(${C30 * S * k} ${0.5 * S * k} ${-C30 * S * k} ${0.5 * S * k} ${e} ${f})`
}
const sideMatrix = (x: number, y: number, z: number, size: number) => {
  const k = size / 100
  const [e, f] = iso([x, y, z])
  return `matrix(${C30 * S * k} ${0.5 * S * k} 0 ${S * k} ${e} ${f})`
}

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

type Block = { id: number; x: number; stamped: boolean; latest: boolean; opacity: number }

export function StampPress() {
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
    return () => { io.disconnect(); mq.removeEventListener('change', onChange) }
  }, [])

  const now = useClock(visible && !reduced)
  // A still frame for reduced motion: blocks at rest, ram just lifted after a stamp.
  const time = reduced ? CYCLE * 0.8 : now
  const step = Math.floor(time / CYCLE)
  const phase = (time % CYCLE) / CYCLE

  const move = ease(clamp(phase / MOVE_END))
  const ramDrop = phase < DOWN_START ? 0 : phase < HIT ? Math.pow(clamp((phase - DOWN_START) / (HIT - DOWN_START)), 2) : phase < UP_START ? 1 : 1 - ease(clamp((phase - UP_START) / (UP_END - UP_START)))
  const flash = phase >= HIT ? Math.max(0, 1 - (phase - HIT) / 0.22) : 0
  const shake = phase >= HIT && phase < HIT + 0.05 ? Math.sin((phase - HIT) * 400) * 1.2 : 0

  // Press geometry. The ram travels from its raised height down onto the top of a block.
  const ram: V3 = [1.35, 1.35, 0.85]
  const contactZ = CUBE
  const raisedZ = contactZ + 2.0
  const ramZ = raisedZ - (raisedZ - contactZ) * ramDrop
  const ramX = PX + CUBE / 2 - ram[0] / 2
  const ramY = -ram[1] / 2
  const armZ = raisedZ + ram[2] + 0.75
  const colW = 1.0
  const colD = 0.8
  const colX = PX + CUBE / 2 - colW / 2
  const colY = -BELT_W - 0.7 - colD
  const armEnd = ram[1] / 2 + 0.3

  // Blocks: slot k at the start of this step moves to k + 1. k = -1 fades in, k + 1 = N fades out.
  const blocks: Block[] = []
  for (let k = -1; k < N; k++) {
    const landed = k + 1
    blocks.push({
      id: step - k,
      x: (k + move) * SP,
      stamped: landed > P || (landed === P && phase >= HIT),
      latest: (landed === P && phase >= HIT) || (landed === P + 1 && phase < HIT),
      opacity: k === -1 ? move : landed === N ? 1 - move : 1,
    })
  }
  blocks.sort((a, b) => a.x - b.x)
  const behind = blocks.filter((b) => b.x < PX - 0.01)
  const atPress = blocks.filter((b) => b.x >= PX - 0.01 && b.x <= PX + 0.01)
  const ahead = blocks.filter((b) => b.x > PX + 0.01)

  // Conveyor: two rails and dense ribs that slide with the blocks.
  const beltStart = -2.2
  const beltEnd = N * SP + 0.6
  const ribGap = 0.24
  const ribOffset = (move * SP) % ribGap
  const ribs: number[] = []
  for (let r = beltStart + 0.15 + ribOffset; r < beltEnd - 0.1; r += ribGap) ribs.push(r)

  const block = (b: Block) => (
    <g key={b.id} opacity={b.opacity}>
      <Box3
        at={[b.x, -CUBE / 2, 0]}
        size={[CUBE, CUBE, CUBE]}
        fills={b.latest ? [BLUE, '#0A2A9A', '#071E70'] : undefined}
        stroke={b.latest ? 'rgba(170,195,255,0.95)' : b.stamped ? 'rgba(90,138,245,0.9)' : LINE}
      />
      {b.stamped && (
        <path d={MARK_PATH} transform={topMatrix(b.x + CUBE * 0.17, -CUBE / 2 + CUBE * 0.17, CUBE, CUBE * 0.66)} fill={b.latest ? '#FFFFFF' : 'none'} stroke={b.latest ? 'none' : BLUE_LIGHT} strokeWidth={b.latest ? 0 : 1.4} vectorEffect="non-scaling-stroke" opacity={b.latest ? 0.85 + 0.15 * flash : 1} />
      )}
    </g>
  )

  // Frame of the drawing, in world units.
  const corners: V3[] = [[beltStart, -BELT_W, 0], [beltEnd, BELT_W, 0], [beltStart, BELT_W, FLOOR], [beltEnd, -BELT_W, FLOOR], [colX, colY, armZ + 0.8], [PX + 3.4, 3.6, FLOOR], [colX + colW, armEnd, armZ + 0.8]]
  const xs = corners.map((c) => iso(c)[0])
  const ys = corners.map((c) => iso(c)[1])
  const vb = [Math.min(...xs) - 16, Math.min(...ys) - 16, Math.max(...xs) - Math.min(...xs) + 32, Math.max(...ys) - Math.min(...ys) + 32]

  // Cables from the press base sweeping out to the front right and down.
  const cable = (i: number) => {
    const [ax, ay] = iso([colX + colW, colY + colD * 0.5, -1.0 - i * 0.18])
    const [bx, by] = iso([PX + 3.2 + i * 0.25, 3.4 + i * 0.2, FLOOR + 0.4])
    return <path key={i} d={`M${ax},${ay} C${ax + 70},${ay + 30} ${bx - 120},${by - 140} ${bx},${by}`} fill="none" stroke={i === 0 ? LINE_MID : LINE_SOFT} strokeWidth={1} />
  }

  return (
    <Box ref={ref} role="img" aria-label="A press stamps the Assetra mark onto blocks moving along a conveyor belt" sx={{ width: '100%', maxWidth: 660, mx: 'auto' }}>
      <svg viewBox={vb.join(' ')} width="100%" style={{ display: 'block', overflow: 'visible', WebkitMaskImage: 'linear-gradient(to bottom, #000 62%, transparent 96%)', maskImage: 'linear-gradient(to bottom, #000 62%, transparent 96%)' }}>
        <defs>
          <radialGradient id="pressGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={BLUE_LIGHT} stopOpacity="0.6" />
            <stop offset="100%" stopColor={BLUE_LIGHT} stopOpacity="0" />
          </radialGradient>
        </defs>

        <g transform={`translate(0 ${shake})`}>
          {/* cables behind everything */}
          {[2, 1, 0].map(cable)}

          {/* press column, behind the belt, and its stepped base */}
          <Box3 at={[colX - 0.35, colY - 0.35, -1.6]} size={[colW + 0.7, colD + 0.7, 0.3]} stroke={LINE_MID} />
          <Box3 at={[colX - 0.15, colY - 0.15, -1.3]} size={[colW + 0.3, colD + 0.3, 0.3]} stroke={LINE_MID} />
          <Box3 at={[colX, colY, -1.0]} size={[colW, colD, armZ + 1.0]} />
          {/* column panel lines */}
          {[0.25, 0.5, 0.75].map((f) => (
            <Line key={f} a={[colX + colW, colY + colD * f, -1.0]} b={[colX + colW, colY + colD * f, armZ]} />
          ))}

          {/* tall legs under the belt, fading into the floor */}
          {[beltStart + 0.6, PX + CUBE / 2 - 0.35, beltEnd - 1.1].map((lx) => (
            <Box3 key={lx} at={[lx, -0.35, FLOOR]} size={[0.7, 0.7, -0.2 - FLOOR]} stroke={LINE_MID} />
          ))}

          {/* conveyor: rails and ribs */}
          <Box3 at={[beltStart, -BELT_W - 0.12, -0.2]} size={[beltEnd - beltStart, 0.12, 0.2]} stroke={LINE_MID} />
          <g>
            {ribs.map((r) => (
              <Line key={r.toFixed(3)} a={[r, -BELT_W, 0]} b={[r, BELT_W, 0]} stroke="rgba(var(--ink),0.34)" />
            ))}
          </g>
          <Box3 at={[beltStart, BELT_W, -0.2]} size={[beltEnd - beltStart, 0.12, 0.2]} stroke={LINE_MID} />
          {/* end caps */}
          <Box3 at={[beltStart - 0.5, -BELT_W - 0.25, -0.35]} size={[0.5, BELT_W * 2 + 0.5, 0.45]} />
          <Box3 at={[beltEnd, -BELT_W - 0.25, -0.35]} size={[0.5, BELT_W * 2 + 0.5, 0.45]} />

          {behind.map(block)}
          {atPress.map(block)}

          {flash > 0 && (() => {
            const [gx, gy] = iso([PX + CUBE / 2, 0, contactZ])
            return <ellipse cx={gx} cy={gy} rx={S * 1.9} ry={S * 1.05} fill="url(#pressGlow)" opacity={flash} />
          })()}

          {/* ram: a stepped head with the mark on its face, the rod, and the arm */}
          <Box3 at={[ramX, ramY, ramZ]} size={ram} />
          <Box3 at={[ramX + 0.15, ramY + 0.15, ramZ + ram[2]]} size={[ram[0] - 0.3, ram[1] - 0.3, 0.25]} stroke={LINE_MID} />
          <path d={MARK_PATH} transform={sideMatrix(ramX + ram[0] * 0.2, ramY + ram[1], ramZ + ram[2] * 0.92, ram[0] * 0.6)} fill="none" stroke="#FFFFFF" strokeWidth={1.3} vectorEffect="non-scaling-stroke" />
          <Box3 at={[PX + CUBE / 2 - 0.16, -0.16, ramZ + ram[2] + 0.25]} size={[0.32, 0.32, Math.max(0.01, armZ - ramZ - ram[2] - 0.25)]} stroke={LINE_MID} />
          <Box3 at={[colX, colY, armZ]} size={[colW, armEnd - colY, 0.8]} />
          {[0.33, 0.66].map((f) => (
            <Line key={f} a={[colX, colY + (armEnd - colY) * f, armZ + 0.8]} b={[colX + colW, colY + (armEnd - colY) * f, armZ + 0.8]} />
          ))}
          {/* status light: lit while the press is moving */}
          {(() => {
            const [lx, ly] = iso([colX + colW / 2, armEnd, armZ + 0.4])
            const on = phase >= DOWN_START && phase < UP_END
            return <circle cx={lx} cy={ly} r={3.2} fill={on ? BLUE_LIGHT : 'none'} stroke={on ? 'none' : LINE_MID} />
          })()}

          {ahead.map(block)}
        </g>
      </svg>
    </Box>
  )
}
