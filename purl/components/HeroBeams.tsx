'use client'
// The hero planet. Each beam rising from the rim is one slice of price in the live ETH / USDG
// pool; its length follows the square root of the money resting in that slice. Orange beams are
// USDG waiting below the price, violet beams are ETH for sale above it, the white flare is now.
import { useEffect, useRef } from 'react'
import type { DepthSnapshot } from '@/lib/types'

type Props = { depth?: DepthSnapshot; active: number; onHover: (i: number | null) => void }

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}
function mix(c1: number[], c2: number[], t: number) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`
}
const EMBER = [229, 83, 43]
const ORANGE = [255, 150, 70]
const VIOLET = [220, 222, 228]
const LAV = [214, 190, 255]

export function HeroBeams({ depth, active, onHover }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const state = useRef({ depth, active, grow: 0, t0: 0, geo: null as null | { cx: number; cy: number; R: number; a0: number; a1: number; n: number } })
  state.current.depth = depth
  state.current.active = active

  useEffect(() => {
    if (depth && !state.current.t0) state.current.t0 = performance.now()
  }, [depth])

  useEffect(() => {
    const cv = ref.current!
    const ctx = cv.getContext('2d')!
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let w = 0
    let h = 0
    let dpr = 1
    let stars: { x: number; y: number; r: number; p: number }[] = []

    const resize = () => {
      const r = cv.getBoundingClientRect()
      dpr = Math.min(2, window.devicePixelRatio || 1)
      w = r.width
      h = r.height
      cv.width = Math.round(w * dpr)
      cv.height = Math.round(h * dpr)
      stars = Array.from({ length: Math.round((w * h) / 5200) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() < 0.08 ? 1.2 : 0.6, p: Math.random() * 6.28 }))
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(cv)

    const draw = (now: number) => {
      const s = state.current
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const mobile = w < 760
      const cx = mobile ? w * 0.58 : w * 0.78
      const R = mobile ? w * 1.15 : h * 1.12
      const cy = mobile ? h * 0.84 + R : h * 0.5 + R
      const topY = cy - R

      // stars
      for (const st of stars) {
        const a = reduce ? 0.5 : 0.35 + 0.35 * Math.sin(now / 1400 + st.p)
        ctx.fillStyle = `rgba(246,241,234,${a})`
        ctx.fillRect(st.x, st.y, st.r, st.r)
      }

      // atmosphere
      const atm = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.2)
      atm.addColorStop(0, 'rgba(220,222,228,0)')
      atm.addColorStop(0.42, 'rgba(220,222,228,0.32)')
      atm.addColorStop(0.5, 'rgba(150,152,158,0.12)')
      atm.addColorStop(1, 'rgba(150,152,158,0)')
      ctx.fillStyle = atm
      ctx.beginPath()
      ctx.arc(cx, cy, R * 1.2, 0, Math.PI * 2)
      ctx.fill()

      // beams
      const d = s.depth
      const n = d?.buckets.length ?? 0
      const span = mobile ? 0.62 : 0.72 // radians each side of the top
      const a0 = -Math.PI / 2 - span
      const a1 = -Math.PI / 2 + span
      s.geo = { cx, cy, R, a0, a1, n }
      if (d && n) {
        const g = reduce ? 1 : Math.min(1, (now - s.t0) / 1600)
        const ease = 1 - Math.pow(1 - g, 3)
        const max = Math.max(...d.buckets.map((b) => Math.sqrt(b.usd))) || 1
        const maxLen = mobile ? h * 0.26 : h * 0.4
        const cell = mobile ? 3 : 4
        const gap = mobile ? 1.6 : 2
        const step = (a1 - a0) / n
        for (let i = 0; i < n; i++) {
          const b = d.buckets[i]
          const ang = a0 + step * (i + 0.5)
          const len = (Math.sqrt(b.usd) / max) * maxLen * ease
          const cells = Math.max(1, Math.floor(len / (cell + gap)))
          const arcW = R * step
          const cols = Math.max(1, Math.floor((arcW - gap) / (cell + gap)))
          const below = b.side === 'below' || (b.side === 'mixed' && b.amount1 * d.token1Usd > b.amount0 * d.token0Usd)
          const isActive = i === s.active
          ctx.save()
          ctx.translate(cx, cy)
          ctx.rotate(ang + Math.PI / 2)
          for (let k = 0; k < cells; k++) {
            const t = k / Math.max(1, cells)
            const flick = reduce ? 1 : 0.82 + 0.18 * Math.sin(now / 260 + i * 1.7 + k * 0.9)
            const alpha = (1 - t * 0.78) * flick * (isActive ? 1 : 0.86)
            ctx.globalAlpha = alpha
            ctx.fillStyle = below ? mix(ORANGE, EMBER, t) : mix(LAV, VIOLET, t)
            if (isActive) ctx.fillStyle = mix([255, 244, 236], below ? ORANGE : LAV, t * 0.8)
            for (let c = 0; c < cols; c++) {
              const x = -arcW / 2 + gap / 2 + c * (cell + gap)
              ctx.fillRect(x, -R - 6 - k * (cell + gap) - cell, cell, cell)
            }
          }
          ctx.restore()
        }
        ctx.globalAlpha = 1
      }

      // planet body
      const body = ctx.createRadialGradient(cx, cy - R * 0.2, R * 0.2, cx, cy, R)
      body.addColorStop(0, '#0b0608')
      body.addColorStop(0.86, '#120a0e')
      body.addColorStop(0.97, '#2b1430')
      body.addColorStop(1, '#5a2b8a')
      ctx.fillStyle = body
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, Math.PI * 2)
      ctx.fill()
      // rim
      ctx.lineWidth = mobile ? 3 : 5
      const rim = ctx.createLinearGradient(cx - R, topY, cx + R * 0.4, topY)
      rim.addColorStop(0, 'rgba(150,152,158,0.9)')
      rim.addColorStop(0.45, 'rgba(245,246,248,1)')
      rim.addColorStop(1, 'rgba(220,222,228,0.9)')
      ctx.strokeStyle = rim
      ctx.shadowColor = 'rgba(220,222,228,0.9)'
      ctx.shadowBlur = 28
      ctx.beginPath()
      ctx.arc(cx, cy, R, Math.PI * 1.02, Math.PI * 1.98)
      ctx.stroke()
      ctx.shadowBlur = 0

      // the price flare
      const fh = h * (mobile ? 0.4 : 0.62)
      const pulse = reduce ? 1 : 0.85 + 0.15 * Math.sin(now / 700)
      const fl = ctx.createLinearGradient(cx, topY - fh, cx, topY)
      fl.addColorStop(0, 'rgba(255,255,255,0)')
      fl.addColorStop(0.7, `rgba(255,248,240,${0.55 * pulse})`)
      fl.addColorStop(1, 'rgba(255,255,255,1)')
      ctx.fillStyle = fl
      ctx.fillRect(cx - 1, topY - fh, 2, fh)
      const glow = ctx.createRadialGradient(cx, topY, 0, cx, topY, mobile ? 70 : 120)
      glow.addColorStop(0, `rgba(255,250,245,${0.95 * pulse})`)
      glow.addColorStop(0.15, 'rgba(240,210,255,0.55)')
      glow.addColorStop(1, 'rgba(220,222,228,0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.ellipse(cx, topY, mobile ? 110 : 190, mobile ? 30 : 46, 0, 0, Math.PI * 2)
      ctx.fill()

      raf = visible ? requestAnimationFrame(draw) : 0
    }
    let visible = true
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !raf) raf = requestAnimationFrame(draw)
    })
    io.observe(cv)
    raf = requestAnimationFrame(draw)

    const pick = (e: PointerEvent) => {
      const g = state.current.geo
      if (!g || !g.n) return
      const r = cv.getBoundingClientRect()
      const x = e.clientX - r.left - g.cx
      const y = e.clientY - r.top - g.cy
      const dist = Math.hypot(x, y)
      const ang = Math.atan2(y, x)
      if (dist < g.R || dist > g.R + h * 0.6 || ang < g.a0 || ang > g.a1) return onHover(null)
      onHover(Math.min(g.n - 1, Math.floor(((ang - g.a0) / (g.a1 - g.a0)) * g.n)))
    }
    const leave = () => onHover(null)
    cv.addEventListener('pointermove', pick)
    cv.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      cv.removeEventListener('pointermove', pick)
      cv.removeEventListener('pointerleave', leave)
    }
  }, [onHover])

  return <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden />
}
