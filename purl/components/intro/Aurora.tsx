'use client'
import { useEffect, useRef } from 'react'

/** A slow green aurora curtain: vertical rays along a sweeping curve, blurred and added onto the sky. */
export function Aurora({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!
    const ctx = cv.getContext('2d')!
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let last = 0
    const size = () => {
      const r = cv.getBoundingClientRect()
      cv.width = Math.round(r.width / 2)
      cv.height = Math.round(r.height / 2)
    }
    size()
    window.addEventListener('resize', size)
    // the curtain's base line, from the upper left down towards the right
    const curve = (u: number, w: number, h: number, t: number) => {
      const x = (-0.1 + u * 1.05) * w
      const y = h * (0.08 + 0.5 * u ** 1.6 + 0.05 * Math.sin(u * 5 + t * 0.25) + 0.03 * Math.sin(u * 13 - t * 0.4))
      return [x, y] as const
    }
    const draw = (now: number) => {
      const t = now / 1000
      const { width: w, height: h } = cv
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'
      const n = 260
      for (let i = 0; i < n; i++) {
        const u = i / n
        const [x, y] = curve(u, w, h, t)
        const fade = Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.8
        const flick = 0.55 + 0.45 * Math.sin(u * 47 + t * 1.3) * Math.sin(u * 19 - t * 0.7)
        const len = h * (0.18 + 0.32 * fade) * (0.7 + 0.3 * Math.sin(u * 9 + t * 0.5))
        const a = 0.26 * fade * flick
        const g = ctx.createLinearGradient(x, y, x - len * 0.25, y - len)
        g.addColorStop(0, `rgba(255,120,200,${a * 0.5})`)
        g.addColorStop(0.06, `rgba(170,255,190,${a * 1.6})`)
        g.addColorStop(0.3, `rgba(60,240,120,${a})`)
        g.addColorStop(1, 'rgba(20,200,90,0)')
        ctx.strokeStyle = g
        ctx.lineWidth = (w / n) * 3.2
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x - len * 0.25, y - len)
        ctx.stroke()
      }
      ctx.globalCompositeOperation = 'source-over'
    }
    const loop = (now: number) => {
      if (now - last > 40) {
        draw(now)
        last = now
      }
      raf = requestAnimationFrame(loop)
    }
    if (still) draw(8000)
    else raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', size)
    }
  }, [])
  return <canvas ref={ref} aria-hidden className={`pointer-events-none [filter:blur(10px)_saturate(1.3)] ${className}`} />
}
