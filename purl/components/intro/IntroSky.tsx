'use client'
// Night sky for the intro: a knit planet that turns slowly, a band of stars and dust, twinkles.
import { useEffect, useRef } from 'react'

const BANDS = [
  ['#1a1a1d', '#5a5d63'],
  ['#1c1c1e', '#6c6f76'],
  ['#18181a', '#55585e'],
  ['#1a1a1d', '#7d8087'],
  ['#1c1c1e', '#8d9097'],
  ['#19191b', '#f4f5f7'],
  ['#161617', '#9ea2a9'],
]
// Fair Isle motifs, 8 stitches wide, one row per entry; 1 = contrast yarn.
const MOTIFS = [
  [0b00011000, 0b00111100, 0b01100110, 0b11000011, 0b01100110, 0b00111100],
  [0b10001000, 0b01010100, 0b00100010, 0b01010100],
  [0b11001100, 0b00110011],
  [0b00010000, 0b00111000, 0b01111100, 0b00111000, 0b00010000],
]

function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
}

export function IntroSky({ className = '', planet: showPlanet = true }: { className?: string; planet?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!
    const ctx = cv.getContext('2d')!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0, h = 0, dpr = 1, raf = 0, last = 0
    let sky: HTMLCanvasElement | null = null
    let twinkles: { x: number; y: number; r: number; p: number }[] = []

    function paintSky() {
      sky = document.createElement('canvas')
      sky.width = w * dpr
      sky.height = h * dpr
      const s = sky.getContext('2d')!
      s.scale(dpr, dpr)
      const g = s.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#010102')
      g.addColorStop(0.6, '#030204')
      g.addColorStop(0.86, '#070406')
      g.addColorStop(1, '#030203')
      s.fillStyle = g
      s.fillRect(0, 0, w, h)
      const r = rng(7)
      // the band: from low left to high centre
      const ax = w * 0.05, ay = h * 0.95, bx = w * 0.42, by = -h * 0.05
      for (let i = 0; i < 70; i++) {
        const t = r()
        const x = ax + (bx - ax) * t + (r() - 0.5) * w * 0.12
        const y = ay + (by - ay) * t + (r() - 0.5) * h * 0.1
        const rad = (0.06 + r() * 0.14) * Math.max(w, h)
        const rg = s.createRadialGradient(x, y, 0, x, y, rad)
        const c = r() < 0.65 ? '220,222,228' : r() < 0.6 ? '200,202,208' : '245,246,248'
        rg.addColorStop(0, `rgba(${c},${0.004 + r() * 0.007})`)
        rg.addColorStop(1, `rgba(${c},0)`)
        s.fillStyle = rg
        s.fillRect(x - rad, y - rad, rad * 2, rad * 2)
      }
      // dust lane
      for (let i = 0; i < 26; i++) {
        const t = r()
        const x = ax + (bx - ax) * t + (r() - 0.5) * w * 0.03
        const y = ay + (by - ay) * t + (r() - 0.5) * h * 0.03
        const rad = (0.02 + r() * 0.05) * Math.max(w, h)
        const rg = s.createRadialGradient(x, y, 0, x, y, rad)
        rg.addColorStop(0, 'rgba(5,3,10,0.35)')
        rg.addColorStop(1, 'rgba(5,3,10,0)')
        s.fillStyle = rg
        s.fillRect(x - rad, y - rad, rad * 2, rad * 2)
      }
      // stars: dense in the band, sparse elsewhere
      const n = Math.round((w * h) / (showPlanet ? 700 : 1400))
      for (let i = 0; i < n; i++) {
        let x: number, y: number
        if (r() < 0.55) {
          const t = r()
          const spread = (r() - 0.5) * (r() - 0.5) * 4
          x = ax + (bx - ax) * t + spread * w * 0.09
          y = ay + (by - ay) * t + spread * h * 0.06
        } else {
          x = r() * w
          y = r() * h * 0.85
        }
        const a = 0.15 + r() * 0.6
        const size = r() < 0.985 ? 0.5 + r() * 0.7 : 1.2 + r() * 0.9
        s.fillStyle = r() < 0.12 ? `rgba(255,214,170,${a})` : r() < 0.2 ? `rgba(214,196,255,${a})` : `rgba(255,255,255,${a})`
        s.fillRect(x, y, size, size)
      }
      twinkles = Array.from({ length: Math.round(n / 40) }, () => ({ x: r() * w, y: r() * h * 0.8, r: 0.7 + r() * 1.1, p: r() * Math.PI * 2 }))
    }

    function planet(t: number) {
      const mobile = w < 700
      const R = mobile ? w * 0.95 : Math.max(h * 0.78, w * 0.34)
      const cx = mobile ? w * 1.02 : w + R * 0.38
      const cy = mobile ? h * 0.36 : h * 0.47
      const cell = Math.max(5, R / 44)
      const rot = t * 0.00002
      // atmosphere glow
      const glow = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.16)
      glow.addColorStop(0, 'rgba(220,222,228,0.22)')
      glow.addColorStop(0.35, 'rgba(220,222,228,0.07)')
      glow.addColorStop(1, 'rgba(220,222,228,0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(cx, cy, R * 1.16, 0, Math.PI * 2)
      ctx.fill()
      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, Math.PI * 2)
      ctx.clip()
      ctx.fillStyle = '#020103'
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2)
      const x0 = Math.max(0, cx - R), y0 = Math.max(0, cy - R), y1 = Math.min(h, cy + R)
      for (let y = y0 - ((y0 - (cy - R)) % cell); y < y1; y += cell) {
        const ny = (y + cell / 2 - cy) / R
        if (Math.abs(ny) >= 1) continue
        const lat = Math.asin(ny)
        const rowIdx = Math.floor((lat + Math.PI / 2) / (cell / R))
        const bandH = 9
        const band = Math.floor(rowIdx / bandH)
        const inBand = rowIdx % bandH
        const [bg, fg] = BANDS[((band % BANDS.length) + BANDS.length) % BANDS.length]
        const motif = MOTIFS[band % MOTIFS.length]
        const mrow = inBand >= 1 && inBand <= motif.length ? motif[inBand - 1] : -1
        const half = Math.sqrt(1 - ny * ny) * R
        for (let x = Math.max(x0, cx - half); x < Math.min(w, cx + half); x += cell) {
          const nx = (x + cell / 2 - cx) / R
          const nz2 = 1 - nx * nx - ny * ny
          if (nz2 <= 0) continue
          const nz = Math.sqrt(nz2)
          const lon = Math.atan2(nx, nz) + rot * 60
          const col = Math.floor(lon / (cell / (R * Math.cos(lat) || 1)) / 1)
          const on = mrow >= 0 && ((mrow >> (((col % 8) + 8) % 8)) & 1) === 1
          // light from the upper left
          const light = Math.max(0, -nx * 0.75 - ny * 0.35 + nz * 0.55)
          ctx.globalAlpha = 0.06 + light * 0.5
          ctx.fillStyle = on ? fg : bg
          ctx.fillRect(x + 0.6, y + 0.6, cell - 1.2, cell - 1.2)
        }
      }
      ctx.globalAlpha = 1
      // terminator and limb
      const shade = ctx.createLinearGradient(cx - R, 0, cx + R * 0.2, 0)
      shade.addColorStop(0, 'rgba(7,4,11,0)')
      shade.addColorStop(1, 'rgba(2,1,3,0.88)')
      ctx.fillStyle = shade
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2)
      ctx.restore()
      ctx.strokeStyle = 'rgba(214,196,255,0.5)'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.arc(cx, cy, R, Math.PI * 0.62, Math.PI * 1.38)
      ctx.stroke()
    }

    function frame(t: number) {
      if (!still && t - last < 33) {
        raf = requestAnimationFrame(frame)
        return
      }
      last = t
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (sky) ctx.drawImage(sky, 0, 0, w, h)
      for (const s of twinkles) {
        const a = 0.5 + 0.5 * Math.sin(t * 0.0015 + s.p)
        ctx.fillStyle = `rgba(255,255,255,${a * 0.7})`
        ctx.fillRect(s.x, s.y, s.r, s.r)
      }
      if (showPlanet) planet(t)
      if (!still) raf = requestAnimationFrame(frame)
    }

    function resize() {
      dpr = Math.min(2, devicePixelRatio || 1)
      w = cv.clientWidth
      h = cv.clientHeight
      cv.width = w * dpr
      cv.height = h * dpr
      paintSky()
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(frame)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(cv)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [showPlanet])
  return <canvas ref={ref} className={className} aria-hidden />
}
