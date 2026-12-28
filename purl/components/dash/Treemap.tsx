'use client'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Coin, Timeframe } from '@/lib/types'
import { fmtPct } from '@/lib/format'
import { TokenIcon } from '../TokenIcon'

type Rect = { x: number; y: number; w: number; h: number; c: Coin }

// Squarified treemap (Bruls, Huizing, van Wijk).
function squarify(items: { v: number; c: Coin }[], x: number, y: number, w: number, h: number): Rect[] {
  const out: Rect[] = []
  const total = items.reduce((s, i) => s + i.v, 0)
  if (!total) return out
  const scale = (w * h) / total
  let rest = items.map((i) => ({ a: i.v * scale, c: i.c }))
  let rx = x, ry = y, rw = w, rh = h
  const worst = (row: { a: number }[], side: number) => {
    const s = row.reduce((t, r) => t + r.a, 0)
    const mx = Math.max(...row.map((r) => r.a))
    const mn = Math.min(...row.map((r) => r.a))
    return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn))
  }
  while (rest.length) {
    const side = Math.min(rw, rh)
    let row = [rest[0]]
    let i = 1
    while (i < rest.length && worst([...row, rest[i]], side) <= worst(row, side)) row.push(rest[i++])
    rest = rest.slice(i)
    const s = row.reduce((t, r) => t + r.a, 0)
    if (rw >= rh) {
      const cw = s / rh
      let cy = ry
      for (const r of row) {
        const ch = r.a / cw
        out.push({ x: rx, y: cy, w: cw, h: ch, c: r.c })
        cy += ch
      }
      rx += cw
      rw -= cw
    } else {
      const ch = s / rw
      let cx = rx
      for (const r of row) {
        const cw2 = r.a / ch
        out.push({ x: cx, y: ry, w: cw2, h: ch, c: r.c })
        cx += cw2
      }
      ry += ch
      rh -= ch
    }
  }
  return out
}

export function tileColor(chg: number | null) {
  if (chg == null) return 'rgb(37,23,25)'
  const t = Math.min(1, Math.abs(chg) / 12)
  if (Math.abs(chg) < 0.05) return 'rgb(37,23,25)'
  const base = [37, 23, 25]
  const to = chg > 0 ? [134, 52, 196] : [178, 44, 30]
  const k = 0.25 + 0.75 * t
  return `rgb(${base.map((b, i) => Math.round(b + (to[i] - b) * k)).join(',')})`
}

export function Treemap({ coins, tf, by }: { coins: Coin[]; tf: Timeframe; by: 'volume' | 'liquidity' }) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current!
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const rects = useMemo(() => {
    const items = coins
      .map((c) => ({ v: Math.sqrt(by === 'volume' ? c.volume[tf] : c.liquidityUsd), c }))
      .filter((i) => i.v > 0)
      .sort((a, b) => b.v - a.v)
      .slice(0, size.w && size.w < 520 ? 26 : 60)
    return size.w ? squarify(items, 0, 0, size.w, size.h) : []
  }, [coins, tf, by, size])

  return (
    <div ref={ref} className="relative h-[420px] w-full overflow-hidden rounded-lg sm:h-[400px]">
      {rects.map((r) => {
        const area = r.w * r.h
        const big = area > 22000
        const mid = area > 6000
        const tiny = r.w < 34 || r.h < 26
        const chg = r.c.change[tf]
        return (
          <Link
            key={r.c.id}
            href={`/markets?q=${encodeURIComponent(r.c.symbol)}`}
            title={`${r.c.name} · ${fmtPct(chg)}`}
            className="group absolute flex flex-col items-center justify-center overflow-hidden border border-ink text-center transition-[filter] duration-200 hover:z-10 hover:brightness-125"
            style={{ left: r.x, top: r.y, width: r.w, height: r.h, background: tileColor(chg) }}
          >
            {!tiny && (
              <>
                {mid && <TokenIcon src={r.c.image} symbol={r.c.symbol} size={big ? 28 : 20} className="mb-1.5 ring-1 ring-white/10" />}
                <span className={`max-w-full truncate px-1 font-semibold tracking-[-0.03em] text-cream ${big ? 'text-[19px]' : mid ? 'text-[14px]' : 'text-[10px]'}`}>{r.c.symbol}</span>
                <span className={`num text-cream/85 ${big ? 'text-[13px]' : mid ? 'text-[11px]' : 'text-[8.5px]'}`}>{fmtPct(chg)}</span>
              </>
            )}
          </Link>
        )
      })}
    </div>
  )
}
