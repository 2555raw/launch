'use client'
// Pool depth as a wall of LED stitches: one column per price slice, orange below the price,
// violet above, a white thread at the current price. Heights use a square-root scale.
import { useEffect, useRef, useState } from 'react'
import type { DepthSnapshot } from '@/lib/types'
import { fmtPrice, fmtUsd, fmtAmount } from '@/lib/format'
import { useLang } from '@/lib/i18n'

export function DepthGrid({ depth, height = 300, className = '' }: { depth?: DepthSnapshot; height?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<{ i: number; x: number } | null>(null)
  const st = useRef({ depth, hover: null as number | null, t0: 0, key: '' })
  st.current.depth = depth
  st.current.hover = hover?.i ?? null
  const { L } = useLang()

  useEffect(() => {
    const k = depth ? `${depth.pool}:${depth.range}:${depth.buckets.length}` : ''
    if (k && k !== st.current.key) {
      st.current.key = k
      st.current.t0 = performance.now()
    }
  }, [depth])

  useEffect(() => {
    const cv = ref.current!
    const ctx = cv.getContext('2d')!
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0, h = 0, dpr = 1, raf = 0
    let noise: number[] = []
    const resize = () => {
      const r = cv.getBoundingClientRect()
      dpr = Math.min(2, window.devicePixelRatio || 1)
      w = r.width
      h = r.height
      cv.width = Math.round(w * dpr)
      cv.height = Math.round(h * dpr)
      noise = Array.from({ length: 4000 }, () => Math.random())
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(cv)
    let visible = true
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !raf) raf = requestAnimationFrame(draw)
    })
    io.observe(cv)

    function draw(now: number) {
      const s = st.current
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const d = s.depth
      const n = d?.buckets.length ?? 40
      const colW = w / n
      const cell = w < 640 ? 2.5 : 3.5
      const gap = w < 640 ? 1.2 : 1.6
      const pitch = cell + gap
      const sub = Math.max(1, Math.floor((colW - gap * 2) / pitch))
      const rows = Math.floor((h - 16) / pitch)
      const base = h - 10
      const max = d ? Math.max(...d.buckets.map((b) => Math.sqrt(b.usd))) || 1 : 1
      const g = reduce ? 1 : Math.min(1, (now - s.t0) / 1200)
      let ni = 0
      for (let i = 0; i < n; i++) {
        const b = d?.buckets[i]
        const frac = b ? Math.sqrt(b.usd) / max : 0
        const delay = Math.abs(i - n / 2) / n
        const gi = Math.max(0, Math.min(1, (g - delay * 0.5) / 0.6))
        const filled = Math.round(frac * rows * (1 - Math.pow(1 - gi, 3)))
        const below = b ? b.side === 'below' || (b.side === 'mixed' && b.amount1 * d!.token1Usd > b.amount0 * d!.token0Usd) : i < n / 2
        const hot = s.hover === i
        const x0 = i * colW + (colW - sub * pitch + gap) / 2
        for (let r = 0; r < rows; r++) {
          const y = base - (r + 1) * pitch
          for (let c = 0; c < sub; c++) {
            const nz = noise[ni++ % noise.length]
            if (r < filled) {
              const t = r / Math.max(1, rows)
              const flick = reduce ? 1 : 0.85 + 0.15 * Math.sin(now / 340 + i * 2.1 + r * 0.7 + c)
              ctx.globalAlpha = (hot ? 1 : 0.9) * flick * (1 - t * 0.35)
              ctx.fillStyle = below ? (hot ? '#ffd2b8' : t < 0.15 ? '#ff8a5c' : '#e5532b') : hot ? '#efe4ff' : t < 0.15 ? '#c7a6ff' : '#9b5cf0'
            } else {
              // sparse dim stitches above each column, like loose yarn
              const over = r - filled
              if (nz > 0.11 - Math.min(0.1, over * 0.004) || over > rows * 0.6) continue
              ctx.globalAlpha = 0.28 * (1 - over / rows)
              ctx.fillStyle = below ? '#e5532b' : '#9b5cf0'
            }
            ctx.fillRect(x0 + c * pitch, y, cell, cell)
          }
        }
      }
      ctx.globalAlpha = 1
      // the current price thread
      if (d) {
        const lo = Math.log(d.buckets[0].lo)
        const hi = Math.log(d.buckets[n - 1].hi)
        const px = ((Math.log(d.price) - lo) / (hi - lo)) * w
        const grd = ctx.createLinearGradient(0, 0, 0, h)
        grd.addColorStop(0, 'rgba(255,255,255,0)')
        grd.addColorStop(0.5, 'rgba(255,255,255,0.9)')
        grd.addColorStop(1, 'rgba(255,255,255,1)')
        ctx.fillStyle = grd
        ctx.fillRect(px - 0.75, 0, 1.5, base)
        ctx.shadowColor = '#fff'
        ctx.shadowBlur = 18
        ctx.fillRect(px - 0.5, h * 0.25, 1, base - h * 0.25)
        ctx.shadowBlur = 0
      }
      raf = visible ? requestAnimationFrame(draw) : 0
    }
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
    }
  }, [])

  const n = depth?.buckets.length ?? 40
  const b = hover && depth ? depth.buckets[hover.i] : null
  return (
    <div ref={wrap} className={`relative ${className}`}>
      <canvas
        ref={ref}
        style={{ height }}
        className="block w-full cursor-crosshair"
        role="img"
        aria-label={
          depth
            ? L(
                `Liquidity depth: ${fmtUsd(depth.belowUsd)} below and ${fmtUsd(depth.aboveUsd)} above the price of ${fmtPrice(depth.price)}`,
                `流动性深度：价格 ${fmtPrice(depth.price)} 下方 ${fmtUsd(depth.belowUsd)}，上方 ${fmtUsd(depth.aboveUsd)}`,
              )
            : L('Liquidity depth, loading', '流动性深度，加载中')
        }
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          const x = e.clientX - r.left
          setHover({ i: Math.min(n - 1, Math.max(0, Math.floor((x / r.width) * n))), x })
        }}
        onPointerLeave={() => setHover(null)}
      />
      {b && depth && hover && (
        <div
          className="pointer-events-none absolute top-2 z-10 w-[210px] rounded-xl border border-line bg-ink-2/95 p-3 text-[11px] shadow-xl backdrop-blur"
          style={{ left: Math.min(Math.max(0, hover.x - 105), (wrap.current?.clientWidth ?? 400) - 210) }}
        >
          <div className="num text-cream">
            {fmtPrice(b.lo)} – {fmtPrice(b.hi)}
          </div>
          <div className="mt-1 text-mute">
            {L('holds', '存有')} <span className="num text-cream">{fmtUsd(b.usd)}</span>
          </div>
          <div className="mt-1.5 grid gap-0.5 text-dim">
            {b.amount0 > 0 && (
              <span>
                <span className="num text-violet-soft">{fmtAmount(b.amount0)}</span> {depth.token0.symbol} {L('for sale', '待售')}
              </span>
            )}
            {b.amount1 > 0 && (
              <span>
                <span className="num text-ember-soft">{fmtAmount(b.amount1)}</span> {depth.token1.symbol} {L('waiting to buy', '等待买入')}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
