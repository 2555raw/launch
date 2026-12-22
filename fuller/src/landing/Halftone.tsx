// A sphere drawn as a dot screen, lit from the upper left, slowly turning; sits behind "What are you working on?".
import { useEffect, useRef } from 'react'

export function HalftoneSphere() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const g = c.getContext('2d')!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0, on = false
    const dpr = Math.min(2, devicePixelRatio || 1)
    const size = () => { c.width = c.clientWidth * dpr; c.height = c.clientHeight * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0) }
    const draw = (time: number) => {
      const w = c.clientWidth, h = c.clientHeight, t = still ? 0 : time / 1000
      g.clearRect(0, 0, w, h)
      const R = Math.min(h * 0.37, w * 0.4), cx = w * (w < 700 ? 0.7 : 0.665), cy = h * 0.36, step = 9
      for (let y = cy - R; y <= cy + R; y += step) for (let x = cx - R; x <= cx + R; x += step) {
        const dx = (x - cx) / R, dy = (y - cy) / R, d2 = dx * dx + dy * dy
        if (d2 > 1) continue
        const dz = Math.sqrt(1 - d2)
        // Light from the upper left, plus faint bands that drift across the surface.
        const lit = Math.max(0, -dx * 0.55 - dy * 0.6 + dz * 0.6)
        const band = 0.5 + 0.5 * Math.sin((dx * 3 + dz * 2) * 2.2 + t * 0.35)
        const v = Math.min(1, lit * (0.75 + 0.35 * band))
        const r = 0.5 + v * 2.3
        g.fillStyle = `rgba(${140 + v * 70},${190 + v * 45},255,${0.04 + v * 0.2})`
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
      }
      // A few loose dots to the right, as in a scan.
      for (let i = 0; i < 26; i++) {
        const x = cx + R * 1.02 + ((i * 53) % 90), y = cy - R * 0.2 + ((i * 97) % (R * 0.9))
        g.fillStyle = `rgba(160,220,255,${0.08 + ((i * 7) % 5) / 30})`; g.fillRect(x, y, 2, 2)
      }
    }
    const loop = (tm: number) => { draw(tm); if (on && !still) raf = requestAnimationFrame(loop) }
    size(); draw(0)
    const ro = new ResizeObserver(() => { size(); draw(performance.now()) }); ro.observe(c)
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; cancelAnimationFrame(raf); if (on) raf = requestAnimationFrame(loop) })
    io.observe(c)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect() }
  }, [])
  return <canvas ref={ref} className="lx-sphere" aria-hidden />
}
