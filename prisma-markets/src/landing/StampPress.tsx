import { useEffect, useRef, useState } from 'react'
import { Box } from '@mui/material'
import { MARK_PATH } from '../components/logoPath'

// An isometric stamping press over a conveyor belt, drawn and animated in SVG.
// Blank blocks appear at the start of the belt and step forward one slot per cycle. When a block
// stops under the press, the ram comes down, the big mark on it lands on the block, and the block
// carries on with a small copy of the mark printed on its top face. Everything is derived from the
// clock, so frames are stateless; the loop pauses when off screen and honours reduced motion.

const S = 46 // px per world unit
const C30 = Math.cos(Math.PI / 6)
const SP = 2.15 // distance between belt slots
const N = 5 // slots on the belt
const P = 2 // slot under the press
const CUBE = 1.05
const BELT_W = 0.95 // half width
const BELT_T = 0.32 // thickness
const BELT_TOP = 0
const PX = P * SP
const CYCLE = 2600 // ms per step

const MOVE_END = 0.38
const DOWN_START = 0.42
const HIT = 0.6
const UP_START = 0.68
const UP_END = 0.94

const LINE = 'rgba(255,255,255,0.55)'
const LINE_SOFT = 'rgba(255,255,255,0.22)'
const FACE_TOP = '#141414'
const FACE_L = '#0d0d0d'
const FACE_R = '#090909'
const BLUE = '#1346E7'
const BLUE_LIGHT = '#5A8AF5'

type V3 = [number, number, number]
const iso = ([x, y, z]: V3): [number, number] => [(x - y) * C30 * S, ((x + y) * 0.5 - z) * S]
const pts = (vs: V3[]) => vs.map((v) => iso(v).map((n) => n.toFixed(2)).join(',')).join(' ')
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
const clamp = (k: number) => Math.min(1, Math.max(0, k))

// The three visible faces (+z top, +y left, +x right) of an axis-aligned box.
function Box3({ at, size, fills = [FACE_TOP, FACE_L, FACE_R], stroke = LINE, opacity = 1, strokeWidth = 1 }: { at: V3; size: V3; fills?: [string, string, string]; stroke?: string; opacity?: number; strokeWidth?: number }) {
  const [x, y, z] = at
  const [w, d, h] = size
  const top: V3[] = [[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]
  const left: V3[] = [[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]
  const right: V3[] = [[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]
  return (
    <g opacity={opacity} strokeLinejoin="round" strokeWidth={strokeWidth} stroke={stroke}>
      <polygon points={pts(left)} fill={fills[1]} />
      <polygon points={pts(right)} fill={fills[2]} />
      <polygon points={pts(top)} fill={fills[0]} />
    </g>
  )
}

// The mark laid flat on a top face (x right, y down the face).
function TopMark({ x, y, z, size, fill, opacity = 1 }: { x: number; y: number; z: number; size: number; fill: string; opacity?: number }) {
  const k = size / 100
  const [e, f] = iso([x, y, z])
  return <path d={MARK_PATH} fill={fill} opacity={opacity} transform={`matrix(${C30 * S * k} ${0.5 * S * k} ${-C30 * S * k} ${0.5 * S * k} ${e} ${f})`} />
}

// The mark standing upright on a +y face.
function SideMark({ x, y, z, size, fill }: { x: number; y: number; z: number; size: number; fill: string }) {
  const k = size / 100
  const [e, f] = iso([x, y, z])
  return <path d={MARK_PATH} fill={fill} transform={`matrix(${C30 * S * k} ${0.5 * S * k} 0 ${S * k} ${e} ${f})`} />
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

  // Ram geometry: it travels from its raised height down onto the top of a block.
  const ramSize: V3 = [1.25, 1.25, 1.1]
  const contactZ = BELT_TOP + CUBE
  const raisedZ = contactZ + 2.1
  const ramZ = raisedZ - (raisedZ - contactZ) * ramDrop
  const ramX = PX + CUBE / 2 - ramSize[0] / 2
  const ramY = -ramSize[1] / 2
  const beamZ = raisedZ + ramSize[2] + 0.55
  const colH = beamZ

  // Blocks: slot k at the start of this step moves to k + 1. k = -1 fades in, k + 1 = N fades out.
  const blocks: { id: number; x: number; stamped: boolean; fresh: boolean; opacity: number }[] = []
  for (let k = -1; k < N; k++) {
    const id = step - k
    const pos = k + move
    const x = pos * SP
    const landed = k + 1
    const stamped = landed > P || (landed === P && phase >= HIT)
    const fresh = landed === P && phase >= HIT
    const opacity = k === -1 ? move : landed === N ? 1 - move : 1
    blocks.push({ id, x, stamped, fresh, opacity })
  }
  blocks.sort((a, b) => a.x - b.x)
  const behind = blocks.filter((b) => b.x < PX - 0.01)
  const atPress = blocks.filter((b) => b.x >= PX - 0.01 && b.x <= PX + 0.01)
  const ahead = blocks.filter((b) => b.x > PX + 0.01)

  // Belt stripes slide with the blocks.
  const beltStart = -1.6
  const beltEnd = N * SP + 0.4
  const stripes: number[] = []
  const stripeGap = SP / 3
  const offset = (move * SP) % stripeGap
  for (let s = beltStart + offset; s < beltEnd; s += stripeGap) stripes.push(s)

  const block = (b: (typeof blocks)[number]) => (
    <g key={b.id} opacity={b.opacity}>
      <Box3 at={[b.x, -CUBE / 2, BELT_TOP]} size={[CUBE, CUBE, CUBE]} fills={b.stamped ? ['#0E1A3A', FACE_L, FACE_R] : undefined} stroke={b.stamped ? 'rgba(90,138,245,0.85)' : LINE} />
      {b.stamped && <TopMark x={b.x + CUBE * 0.16} y={-CUBE / 2 + CUBE * 0.16} z={BELT_TOP + CUBE} size={CUBE * 0.68} fill={b.fresh ? '#FFFFFF' : BLUE_LIGHT} opacity={b.fresh ? 0.6 + 0.4 * flash : 1} />}
    </g>
  )

  // Frame of the drawing, in world units, padded for the press and belt ends.
  const corners: V3[] = [[beltStart, -BELT_W - 1.4, -BELT_T - 1.2], [beltEnd, BELT_W + 1.6, -BELT_T - 1.2], [beltStart, BELT_W + 1.6, 0], [PX - 0.6, -BELT_W - 1.4, beamZ + 0.95], [beltEnd, -BELT_W, colH]]
  const xs = corners.map((c) => iso(c)[0])
  const ys = corners.map((c) => iso(c)[1])
  const vb = [Math.min(...xs) - 20, Math.min(...ys) - 20, Math.max(...xs) - Math.min(...xs) + 40, Math.max(...ys) - Math.min(...ys) + 40]

  // A gooseneck (C-frame) press: one column behind the belt and an arm reaching over it, so
  // nothing stands between the viewer and the block being stamped.
  const colW = 0.95
  const colD = 0.7
  const colYBack = -BELT_W - 0.55 - colD
  const colX = PX + CUBE / 2 - colW / 2
  const armEnd = ramSize[1] / 2 + 0.25

  return (
    <Box ref={ref} role="img" aria-label="A press stamps the Prisma mark onto blocks moving along a conveyor belt" sx={{ width: '100%', maxWidth: 640, mx: 'auto' }}>
      <svg viewBox={vb.join(' ')} width="100%" style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          <radialGradient id="pressGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={BLUE_LIGHT} stopOpacity="0.55" />
            <stop offset="100%" stopColor={BLUE_LIGHT} stopOpacity="0" />
          </radialGradient>
        </defs>

        <g transform={`translate(0 ${shake})`}>
          {/* floor shadow and base plate */}
          <polygon points={pts([[PX - 1.6, -2.4, -BELT_T - 1.2], [PX + 2.6, -2.4, -BELT_T - 1.2], [PX + 2.6, 2.6, -BELT_T - 1.2], [PX - 1.6, 2.6, -BELT_T - 1.2]])} fill="none" stroke={LINE_SOFT} strokeDasharray="4 5" />

          {/* column behind the belt */}
          <Box3 at={[colX, colYBack, -BELT_T - 1.2]} size={[colW, colD, colH + BELT_T + 1.2]} />

          {/* belt: legs, slab, stripes */}
          {[0.6, N * SP - 0.6].map((lx) => (
            <Box3 key={lx} at={[lx, -0.25, -BELT_T - 1.2]} size={[0.5, 0.5, 1.2]} stroke={LINE_SOFT} />
          ))}
          <Box3 at={[beltStart, -BELT_W, -BELT_T]} size={[beltEnd - beltStart, BELT_W * 2, BELT_T]} />
          <g stroke={LINE_SOFT} strokeWidth={1}>
            {stripes.map((s) => {
              const [a, b] = [iso([s, -BELT_W, BELT_TOP]), iso([s, BELT_W, BELT_TOP])]
              return <line key={s.toFixed(3)} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
            })}
          </g>
          {/* rollers at the belt ends */}
          {[beltStart, beltEnd].map((rx) => {
            const [cx, cy] = iso([rx, 0, -BELT_T / 2])
            return <ellipse key={rx} cx={cx} cy={cy} rx={BELT_W * C30 * S} ry={BELT_T * S * 0.7} fill="none" stroke={LINE_SOFT} />
          })}

          {behind.map(block)}
          {atPress.map(block)}

          {/* hit glow on the block under the press */}
          {flash > 0 && (() => {
            const [gx, gy] = iso([PX + CUBE / 2, 0, contactZ])
            return <ellipse cx={gx} cy={gy} rx={S * 1.8} ry={S * 1.0} fill="url(#pressGlow)" opacity={flash} />
          })()}

          {/* ram, piston rod and the arm that holds them */}
          <Box3 at={[ramX, ramY, ramZ]} size={ramSize} fills={['#121212', BLUE, '#0B2A8F']} stroke="rgba(150,180,255,0.9)" />
          <SideMark x={ramX + ramSize[0] * 0.14} y={ramY + ramSize[1]} z={ramZ + ramSize[2] * 0.86} size={ramSize[0] * 0.72} fill="#FFFFFF" />
          <Box3 at={[PX + CUBE / 2 - 0.2, -0.2, ramZ + ramSize[2]]} size={[0.4, 0.4, Math.max(0.01, beamZ - ramZ - ramSize[2])]} stroke={LINE_SOFT} />
          <Box3 at={[colX, colYBack, beamZ]} size={[colW, armEnd - colYBack, 0.75]} />
          {/* status light: lit while the press is moving */}
          {(() => {
            const [lx, ly] = iso([colX + colW / 2, armEnd, beamZ + 0.38])
            return <circle cx={lx} cy={ly} r={3.4} fill={phase >= DOWN_START && phase < UP_END ? BLUE_LIGHT : 'rgba(255,255,255,0.25)'} />
          })()}

          {ahead.map(block)}
        </g>
      </svg>
    </Box>
  )
}
