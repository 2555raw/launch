import { AnimatePresence, animate, useReducedMotion } from 'motion/react'
import * as m from 'motion/react-client'
import { arc } from 'd3-shape'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { byWeight, TOKENS, type Basket } from './data'
import { pct, usd } from './format'
import { shadeOnDark } from './palette'
import { EASE } from './ui'

const TAU = Math.PI * 2
const GAP = 5
type Span = [number, number]
const ring = arc<unknown, { innerRadius: number; outerRadius: number; startAngle: number; endAngle: number }>()

const toAngles = (parts: number[]): Span[] => {
  const sum = parts.reduce((a, b) => a + b, 0)
  let at = 0
  return parts.map((p) => [at, (at += (p / sum) * TAU)])
}

/** Shares of the circle, with no share under `min`: the larger slices give up the room. */
function withMinimum(weights: number[], min: number) {
  const sum = weights.reduce((a, b) => a + b, 0)
  const share = weights.map((w) => w / sum)
  const small = new Set<number>()
  let again = min * weights.length < 1
  while (again) {
    again = false
    const room = 1 - small.size * min
    const rest = weights.reduce((a, w, i) => (small.has(i) ? a : a + w), 0)
    weights.forEach((w, i) => {
      if (small.has(i)) return
      share[i] = (w / rest) * room
      if (share[i] < min) { small.add(i); again = true }
    })
  }
  return share.map((s, i) => (small.has(i) ? min : s))
}

export type PieProps = {
  bucket: Basket
  amount: number | null
  /** Shows this person's photo in the middle. */
  face?: string
  /** An empty, greyed out wheel. */
  ghost?: boolean
  focus: string | null
  onFocus: (symbol: string | null) => void
}

export function Pie({ bucket, amount, focus, onFocus, face, ghost = false }: PieProps) {
  const box = useRef<HTMLDivElement>(null)
  const still = useReducedMotion()
  const [size, setSize] = useState(0)
  const outer = Math.max(0, size / 2 - 12)
  const inner = outer * (size < 480 ? 0.5 : 0.55)
  const band = outer - inner
  const mid = (outer + inner) / 2
  const items = byWeight(bucket)
  const count = items.length
  const target = toAngles(withMinimum(items.map((h) => h.w), size && !ghost ? 20.5 / (TAU * mid) : 0))
  const [spans, setSpans] = useState<Span[]>(() => target.map(() => [0, 0]))
  const current = useRef(spans)

  useLayoutEffect(() => {
    const el = box.current!
    const measure = () => setSize(Math.min(el.clientWidth, el.clientHeight))
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  // Slices move from where they are to the new basket; extra ones fold into the end of the circle.
  const key = target.map((t, i) => items[i].s + t[1].toFixed(3)).join()
  useEffect(() => {
    const from = current.current
    const total = Math.max(from.length, count)
    const opening = from.every((s) => s[1] === 0)
    const born: Span = opening ? [0, 0] : [TAU, TAU]
    const step = (t: number) => {
      const next = Array.from({ length: total }, (_, i): Span => {
        const a = from[i] ?? born
        const b = target[i] ?? [TAU, TAU]
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      })
      current.current = t === 1 ? next.slice(0, count) : next
      setSpans(current.current)
    }
    if (still) return step(1)
    const run = animate(0, 1, { duration: opening ? 0.7 : 0.42, ease: EASE, onUpdate: step, onComplete: () => step(1) })
    return () => run.stop()
    // `key` stands for `target`, which is a new array on every render.
  }, [key, still])

  const hot = ghost ? undefined : items.find((h) => h.s === focus)
  const path = (s: Span, grow: number) => {
    const pad = Math.min(GAP / mid, (s[1] - s[0]) * 0.4) / 2
    return ring.cornerRadius(Math.min(26, band * 0.2))({
      innerRadius: inner + grow * 0.4,
      outerRadius: outer + grow,
      startAngle: s[0] + pad,
      endAngle: s[1] - pad,
    }) ?? ''
  }

  return (
    <div
      ref={box}
      className="pie"
      translate="no"
      role="group"
      aria-label={ghost ? 'Empty portfolio' : `${bucket.name}: ${items.map((h) => `${h.s} ${pct(h.w)}`).join(', ')}`}
    >
      {size > 0 && (
        <svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} onPointerLeave={() => onFocus(null)}>
          {spans.map((s, i) => {
            if (s[1] - s[0] < 0.004) return null
            const h = items[i]
            const color = shadeOnDark(Math.min(i, count - 1), count)
            const isHot = !!hot && h?.s === hot.s
            return (
              <g
                key={i}
                className="slice"
                data-s={h?.s}
                data-dim={!!hot && !isHot}
                onPointerEnter={(e) => { if (h && !ghost && e.pointerType === 'mouse') onFocus(h.s) }}
                onClick={() => { if (h && !ghost) onFocus(isHot ? null : h.s) }}
              >
                <m.path d={path(s, isHot ? 9 : 0)} fill={ghost ? '#12233a' : color.bg} />
                {h && !ghost && (
                  <SliceLabel symbol={h.s} share={pct(h.w)} span={s} target={target[i] ?? s} mid={mid} band={band} fill={color.text} />
                )}
              </g>
            )
          })}
        </svg>
      )}
      <div className="hub" style={{ width: inner * 2 - 28, height: inner * 2 - 28 }}>
        <AnimatePresence initial={false}>
          <m.div
            key={hot ? 'hot' : (face ?? (ghost ? 'ghost' : 'sum'))}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE }}
          >
            {hot ? (
              <>
                <b translate="no" style={{ fontSize: Math.min(inner * 0.42, (inner * 1.45) / (hot.s.length * 0.68)) }}>{hot.s}</b>
                <span>{TOKENS[hot.s].name}</span>
                <span className="v">{amount === null ? pct(hot.w) : `${usd((amount * hot.w) / 100)}, ${pct(hot.w)}`}</span>
              </>
            ) : ghost ? (
              <span>Nothing here yet</span>
            ) : face ? (
              <img src={`people/${face}.jpg`} alt="" />
            ) : bucket.id === 'combined' ? (
              <>
                <b style={{ fontSize: inner * 0.5 }}>{count}</b>
                <span>holdings across your baskets</span>
              </>
            ) : (
              <>
                <b style={{ fontSize: Math.min(inner * 0.4, (inner * 1.5) / (usd(amount ?? 0).length * 0.58)) }}>{usd(amount ?? 0)}</b>
                <span>{count} holdings</span>
              </>
            )}
          </m.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

type LabelProps = { symbol: string; share: string; span: Span; target: Span; mid: number; band: number; fill: string }

/** Two upright lines where they fit, otherwise one line along the slice. */
function SliceLabel({ symbol, share, span, target, mid, band, fill }: LabelProps) {
  const angle = (span[0] + span[1]) / 2 - Math.PI / 2
  const length = (target[1] - target[0]) * mid - GAP
  const chars = Math.max(symbol.length, 2)
  const room = Math.min(length, band)
  const big = Math.min((room * 0.84) / (chars * 0.68), band * 0.27, 46)
  const small = Math.max(11, Math.min(17, big * 0.62))
  const single = Math.min(length * 0.72, (band * 0.76) / ((chars + share.length + 0.6) * 0.6), 24)
  const stacked = big >= 12 && big + small * 1.3 <= room * 0.72 && small * share.length * 0.58 <= room * 0.72 && big >= single * 0.8
  const turn = (angle * 180) / Math.PI + (Math.cos(angle) < 0 ? 180 : 0)
  return (
    <g
      transform={`translate(${Math.cos(angle) * mid} ${Math.sin(angle) * mid})${stacked ? '' : ` rotate(${turn})`}`}
      fill={fill}
      textAnchor="middle"
    >
      {stacked ? (
        <>
          <text fontSize={big} y={big * 0.12} className="tick">{symbol}</text>
          <text fontSize={small} y={big * 0.12 + small * 1.35} className="amt">{share}</text>
        </>
      ) : (
        <text fontSize={single} y={single * 0.35} className="line">
          {symbol}<tspan dx={single * 0.35} className="amt">{share}</tspan>
        </text>
      )}
    </g>
  )
}
