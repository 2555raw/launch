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
      const x = (-0.15 + u * 1.3) * w
      const y = h * (0.1 + 0.62 * u ** 1.5 + 0.06 * Math.sin(u * 5 + t * 0.22) + 0.025 * Math.sin(u * 13 - t * 0.37))
      return [x, y] as const
    }
    const draw = (now: number) => {
      const t = now / 1000
      const { width: w, height: h } = cv
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'
      const n = 420
      for (let i = 0; i < n; i++) {
        const u = i / n
        const [x, y] = curve(u, w, h, t)
        const fade = Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.8
        const flick = 0.55 + 0.45 * Math.sin(u * 47 + t * 1.3) * Math.sin(u * 19 - t * 0.7)
        const len = h * (0.3 + 0.5 * fade) * (0.72 + 0.28 * Math.sin(u * 9 + t * 0.5))
        const a = 0.2 * fade * flick
        const g = ctx.createLinearGradient(x, y, x - len * 0.18, y - len)
        // real aurora: a faint pink hem, a bright green-white base, green body, a lilac crown that fades out
        g.addColorStop(0, `rgba(255,140,210,${a * 0.45})`)
        g.addColorStop(0.04, `rgba(190,255,205,${a * 1.5})`)
        g.addColorStop(0.22, `rgba(70,240,130,${a * 1.05})`)
        g.addColorStop(0.55, `rgba(40,200,120,${a * 0.45})`)
        g.addColorStop(0.78, `rgba(150,110,230,${a * 0.22})`)
        g.addColorStop(1, 'rgba(120,90,220,0)')
        ctx.strokeStyle = g
        ctx.lineWidth = (w / n) * 3.6
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x - len * 0.18, y - len)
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
