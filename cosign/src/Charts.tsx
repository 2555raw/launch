import { animate } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { change, DAYS, SPY, type Basket } from './data'
import { day, signedPct } from './format'
import { reduced } from './ui'

const line = (values: number[], x: (i: number) => number, y: (v: number) => number) =>
  values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')

/** The small line on the gallery cards. */
export function Spark({ series }: { series: number[] }) {
  const min = Math.min(...series)
  const max = Math.max(...series)
  const d = line(series, (i) => (i / (series.length - 1)) * 100, (v) => 2 + (1 - (v - min) / (max - min)) * 24)
  return (
    <svg className="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** Three simulated months against the S&P 500, with a value readout under the pointer. */
export function Chart({ bucket }: { bucket: Basket }) {
  const box = useRef<HTMLDivElement>(null)
  const own = useRef<SVGPathElement>(null)
  const [width, setWidth] = useState(0)
  const [at, setAt] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = box.current!
    const measure = () => setWidth(el.clientWidth)
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  const ready = width > 0
  useEffect(() => {
    const p = own.current
    if (!ready || !p || reduced()) return
    p.setAttribute('pathLength', '1')
    const clear = () => { p.removeAttribute('pathLength'); p.style.strokeDasharray = '' }
    const run = animate(0, 1, { duration: 0.6, ease: (t) => 1 - (1 - t) ** 3, onUpdate: (v) => { p.style.strokeDasharray = `${v} 1` }, onComplete: clear })
    return () => { run.stop(); clear() }
  }, [bucket.id, ready])

  const all = [...bucket.series, ...SPY]
  const min = Math.min(...all)
  const max = Math.max(...all)
  const last = DAYS.length - 1
  const x = (i: number) => (i / last) * width
  const y = (v: number) => 6 + (1 - (v - min) / (max - min)) * 138
  const i = at ?? last
  return (
    <figure className="chart">
      <figcaption>
        <b>{signedPct(bucket.series[i] - 100)}</b> <span>S&amp;P 500 {signedPct(SPY[i] - 100)}</span>
        <time>{at === null ? `${day(DAYS[0])} to ${day(DAYS[last])}` : day(DAYS[i])}</time>
      </figcaption>
      <div
        ref={box}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setAt(Math.max(0, Math.min(last, Math.round(((e.clientX - r.left) / r.width) * last))))
        }}
        onPointerLeave={() => setAt(null)}
      >
        {ready && (
          <svg width={width} height={150} role="img" aria-label={`Simulated change ${signedPct(change(bucket.series))}, S&P 500 ${signedPct(change(SPY))}`}>
            <line x1={0} x2={width} y1={y(100)} y2={y(100)} stroke="var(--line)" />
            <path d={line(SPY, x, y)} fill="none" stroke="var(--soft)" strokeWidth={1.5} />
            <path ref={own} d={line(bucket.series, x, y)} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinejoin="round" />
            {at !== null && (
              <>
                <line x1={x(i)} x2={x(i)} y1={0} y2={150} stroke="var(--ink)" />
                <circle cx={x(i)} cy={y(bucket.series[i])} r={5} fill="var(--accent)" />
              </>
            )}
          </svg>
        )}
      </div>
      <p>Simulated with today’s weights over the last three months. Nobody earned these returns, and past prices don’t predict future ones.</p>
    </figure>
  )
}
