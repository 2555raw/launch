import { animate, useInView } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import * as m from 'motion/react-client'

export const EASE = [0.22, 1, 0.36, 1] as const
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export const scrollMode = (): ScrollBehavior => (reduced() ? 'auto' : 'smooth')

export const Face = ({ id }: { id: string }) => (
  <img className="face" src={`people/${id}.jpg`} alt="" width="640" height="640" />
)

export const Mark = () => (
  <svg className="mark" viewBox="0 0 228 228" fill="currentColor" aria-hidden="true">
    <rect width="62" height="148" rx="31" />
    <rect y="166" width="62" height="62" rx="31" />
    <rect x="80" width="148" height="62" rx="31" />
    <rect x="80" y="166" width="148" height="62" rx="31" />
  </svg>
)

export const Arrow = () => (
  <svg className="arrow" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" />
  </svg>
)

export const Glow = () => <div className="glow" aria-hidden="true"><i /><i /><i /><i /></div>
export const Corners = () => <span className="corners" aria-hidden="true"><i /><i /><i /><i /></span>

/** Fades its content up the first time it scrolls into view. */
export const Reveal = ({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) => (
  <m.div
    className={className}
    initial={{ opacity: 0, y: 24 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: '0px 0px -6% 0px' }}
    transition={{ duration: 0.6, delay, ease: EASE }}
  >
    {children}
  </m.div>
)

type CountProps = { to: number; duration: number; decimals?: number; prefix?: string; onLoad?: boolean }

/** A number that counts up to its value, and from the old value to the new one when it changes. */
export function Count({ to, duration, decimals, prefix = '', onLoad = false }: CountProps) {
  const box = useRef<HTMLSpanElement>(null)
  const text = useRef<HTMLSpanElement>(null)
  const now = useRef(0)
  const seen = useInView(box, { once: true })
  const go = onLoad || seen
  const places = decimals ?? (String(to).split('.')[1] ?? '').length
  const show = (n: number) => prefix + n.toLocaleString('en-US', { minimumFractionDigits: places, maximumFractionDigits: places })
  const format = useRef(show)
  useLayoutEffect(() => { format.current = show })
  const [first] = useState(() => show(0))

  useEffect(() => {
    if (!go) return
    const set = (n: number) => {
      now.current = n
      if (text.current) text.current.textContent = format.current(n)
    }
    if (reduced()) return set(to)
    const run = animate(now.current, to, { duration, ease: [0.33, 1, 0.68, 1], onUpdate: set, onComplete: () => set(to) })
    return () => run.stop()
  }, [go, to, duration])

  return <span ref={box} style={{ fontVariantNumeric: 'tabular-nums' }}><span ref={text}>{first}</span></span>
}
