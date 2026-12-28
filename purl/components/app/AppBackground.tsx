'use client'
// The app's animated background, chosen in Appearance settings.
import { useEffect, useRef } from 'react'
import { useTheme } from '@/lib/theme'

const hexRgb = (h: string) => [0, 2, 4].map((i) => parseInt(h.replace('#', '').slice(i, i + 2), 16))

export function AppBackground() {
  const { theme } = useTheme()
  const ref = useRef<HTMLCanvasElement>(null)
  const { accent, accent2, light, motion, preset } = theme
  const aurora = accent2 !== accent
  // The only background: the aurora band, in silver.
  const bg = 'aurora' as string
  const bgColor = 'mono' as string

  useEffect(() => {
    if (bg === 'none') return
    const cv = ref.current!
    const ctx = cv.getContext('2d')!
    const still = motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches
    const a = hexRgb(accent)
    const mono = light ? [26, 18, 20] : [235, 232, 228]
    const c1 = aurora ? a : mono
    const c2 = aurora ? hexRgb(accent2) : mono
    const thread = aurora ? c2 : [74, 222, 128]
    const col = (c: number[], al: number) => `rgba(${c[0]},${c[1]},${c[2]},${al})`
    let w = 0, h = 0, raf = 0, last = 0
    const scale = bg === 'aurora' ? 0.5 : 1
    const parts = Array.from({ length: 140 }, (_, i) => ({ x: Math.random(), y: Math.random(), z: Math.random(), s: (i * 9301) % 7 }))

    function resize() {
      const dpr = Math.min(2, devicePixelRatio || 1) * scale
      w = cv.clientWidth
      h = cv.clientHeight
      cv.width = Math.round(w * dpr)
      cv.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    function draw(t: number) {
      ctx.clearRect(0, 0, w, h)
      const s = t / 1000
      if (bg === 'grid') {
        const hy = h * 0.52
        ctx.lineWidth = 1
        for (let i = 0; i < 18; i++) {
          const p = (i + ((s * 0.25) % 1)) / 18
          const y = hy + (h - hy) * p * p
          ctx.strokeStyle = col(c1, 0.05 + p * 0.16)
          ctx.beginPath()
          ctx.moveTo(0, y)
          ctx.lineTo(w, y)
          ctx.stroke()
        }
        for (let i = -20; i <= 20; i++) {
          ctx.strokeStyle = col(c1, 0.09)
          ctx.beginPath()
          ctx.moveTo(w / 2 + i * 16, hy)
          ctx.lineTo(w / 2 + i * w * 0.12, h)
          ctx.stroke()
        }
        const g = ctx.createLinearGradient(0, hy - 120, 0, hy + 10)
        g.addColorStop(0, col(c1, 0))
        g.addColorStop(1, col(c1, 0.12))
        ctx.fillStyle = g
        ctx.fillRect(0, hy - 120, w, 130)
        const sy = (s * 60) % h
        ctx.fillStyle = col(c1, 0.035)
        ctx.fillRect(0, sy, w, 2)
      } else if (bg === 'horizon') {
        const R = Math.max(w, h) * 1.25
        const cx = w * 0.5, cy = h * 0.9 + R
        const breathe = 0.85 + 0.15 * Math.sin(s * 0.6)
        const g = ctx.createRadialGradient(cx, cy, R * 0.97, cx, cy, R * 1.12)
        g.addColorStop(0, col(c1, 0.32 * breathe))
        g.addColorStop(0.3, col(c1, 0.12 * breathe))
        g.addColorStop(1, col(c1, 0))
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
        ctx.fillStyle = light ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.55)'
        ctx.beginPath()
        ctx.arc(cx, cy, R, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = col(c1, 0.7)
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.arc(cx, cy, R, Math.PI * 1.25, Math.PI * 1.75)
        ctx.stroke()
        const sx = cx + Math.sin(s * 0.15) * w * 0.3
        const sg = ctx.createRadialGradient(sx, h * 0.9, 0, sx, h * 0.9, 220)
        sg.addColorStop(0, col(c2, 0.25))
        sg.addColorStop(1, col(c2, 0))
        ctx.fillStyle = sg
        ctx.fillRect(0, 0, w, h)
      } else if (bg === 'waves') {
        for (let k = 0; k < 9; k++) {
          ctx.strokeStyle = col(k % 3 === 0 ? c2 : c1, 0.06 + (k / 9) * 0.12)
          ctx.lineWidth = 1.2
          ctx.beginPath()
          for (let x = 0; x <= w; x += 6) {
            const y = h * 0.55 + Math.sin(x * 0.006 + s * (0.5 + k * 0.07) + k) * (30 + k * 9) * Math.sin(x * 0.0018 + s * 0.2) + (k - 4) * 14
            x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
          }
          ctx.stroke()
        }
      } else if (bg === 'aurora') {
        // broad diagonal ribbons of grey smoke, drifting slowly
        ctx.filter = 'blur(48px)'
        ctx.lineCap = 'round'
        const bands = [
          { x0: -0.1, y0: 1.05, x1: 0.35, y1: 0.55, x2: 0.62, y2: 0.1, x3: 0.95, y3: -0.15, wd: 0.11, al: 0.2 },
          { x0: 0.15, y0: 1.15, x1: 0.48, y1: 0.75, x2: 0.7, y2: 0.45, x3: 1.15, y3: 0.05, wd: 0.07, al: 0.14 },
          { x0: -0.2, y0: 0.55, x1: 0.15, y1: 0.42, x2: 0.3, y2: 0.2, x3: 0.55, y3: -0.1, wd: 0.05, al: 0.1 },
          { x0: 0.55, y0: 1.2, x1: 0.75, y1: 0.95, x2: 0.9, y2: 0.7, x3: 1.2, y3: 0.55, wd: 0.06, al: 0.11 },
          { x0: 0.05, y0: 1.1, x1: 0.4, y1: 0.7, x2: 0.66, y2: 0.3, x3: 1.05, y3: 0.0, wd: 0.05, al: 0.07, green: true },
        ]
        bands.forEach((b, i) => {
          const dx = Math.sin(s * 0.05 + i * 1.7) * 0.03, dy = Math.cos(s * 0.04 + i) * 0.03
          ctx.strokeStyle = 'green' in b ? col(thread, b.al) : col(i % 2 ? c2 : c1, aurora ? b.al * 0.75 : b.al)
          ctx.lineWidth = Math.max(w, h) * b.wd
          ctx.beginPath()
          ctx.moveTo((b.x0 + dx) * w, (b.y0 + dy) * h)
          ctx.bezierCurveTo((b.x1 - dx) * w, (b.y1 + dy) * h, (b.x2 + dx) * w, (b.y2 - dy) * h, (b.x3 - dx) * w, (b.y3 + dy) * h)
          ctx.stroke()
          ctx.lineWidth *= 0.35
          ctx.strokeStyle = 'green' in b ? col(thread, b.al * 0.8) : col(i % 2 ? c2 : c1, (aurora ? 0.75 : 0.9) * b.al)
          ctx.stroke()
        })
        ctx.filter = 'none'
      } else if (bg === 'dust') {
        for (const p of parts) {
          const x = ((p.x + s * 0.004 * (0.3 + p.z)) % 1) * w
          const y = ((p.y + Math.sin(s * 0.1 + p.s) * 0.01) % 1) * h
          const r = 0.6 + p.z * 1.8
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(s * 0.8 + p.s * 3))
          ctx.fillStyle = col(p.s % 3 === 0 ? c2 : c1, (0.15 + p.z * 0.5) * tw)
          ctx.fillRect(x, y, r, r)
        }
        const g = ctx.createRadialGradient(w * 0.7, h * 0.2, 0, w * 0.7, h * 0.2, Math.max(w, h) * 0.6)
        g.addColorStop(0, col(c1, 0.1))
        g.addColorStop(1, col(c1, 0))
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
      }
    }

    function frame(t: number) {
      if (t - last >= 33) {
        last = t
        draw(t)
      }
      raf = requestAnimationFrame(frame)
    }
    resize()
    const ro = new ResizeObserver(() => {
      resize()
      if (still) draw(0)
    })
    ro.observe(cv)
    if (still) draw(0)
    else raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [bg, bgColor, accent, accent2, aurora, light, motion, preset])

  if (bg === 'none') return null
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-0 h-full w-full"  />
}
