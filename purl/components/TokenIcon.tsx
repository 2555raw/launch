/* eslint-disable @next/next/no-img-element */
'use client'
import { useState } from 'react'
import { KnitAvatar } from './Knit'

export function TokenIcon({ src, symbol, size = 24, className = '' }: { src?: string | null; symbol: string; size?: number; className?: string }) {
  const [broken, setBroken] = useState(false)
  if (!src || broken)
    return (
      <span className={`inline-grid shrink-0 place-items-center rounded-full bg-ink-4 font-mono text-[9px] font-semibold text-mute ${className}`} style={{ width: size, height: size }} aria-hidden>
        {symbol.slice(0, 2).toUpperCase()}
      </span>
    )
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setBroken(true)}
      className={`shrink-0 rounded-full bg-ink-4 object-cover ${className}`}
      style={{ width: size, height: size }}
    />
  )
}

export { KnitAvatar }
