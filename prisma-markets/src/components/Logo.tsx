import '@fontsource-variable/source-sans-3'
import { Box } from '@mui/material'
import { BRAND, t } from '../theme/tokens'
import { pub } from '../lib/base'
import { useId } from 'react'
import { MARK_BLOCKS, MARK_BLOCKS_TRANSFORM, MARK_PATH } from './logoPath'

export const MARK_SRC = pub('/brand/prisma-mark.svg')

// The Baoqi mark as an inline icon; it keeps the brand blue unless a colour is passed.
export function MarkIcon({ size = 16, color = t.color.mark }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill={color} aria-hidden style={{ display: 'block', flexShrink: 0 }}>
      <path d={MARK_PATH} fillRule="evenodd" />
    </svg>
  )
}

// The mark in off-white on a near-black rounded tile, as used beside the name.
export function MarkTile({ size = 26 }: { size?: number }) {
  return (
    <Box aria-hidden sx={{ width: size, height: size, borderRadius: `${Math.round(size * 0.24)}px`, background: '#0E0B09', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
      <MarkIcon size={Math.round(size * 0.64)} color="#F6F1EA" />
    </Box>
  )
}

// The mark as six blocks under a gooey filter: at rest it shows the crisp path; on hover of the parent .bq-logo the
// blocks drift apart like drops and melt back together.
function AnimatedMark({ size, color }: { size: number; color: string }) {
  const id = 'goo' + useId().replace(/:/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill={color} aria-hidden className="bq-mark" style={{ display: 'block', flexShrink: 0, overflow: 'visible' }}>
      <defs>
        <filter id={id} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="b" />
          <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" />
        </filter>
      </defs>
      <path className="bq-still" d={MARK_PATH} fillRule="evenodd" />
      <g className="bq-goo" filter={`url(#${id})`} transform={MARK_BLOCKS_TRANSFORM}>
        {MARK_BLOCKS.map((b, i) => (
          <rect key={i} className="bq-block" x={b.x - 1.4} y={b.y - 1.4} width={b.w + 2.8} height={b.h + 2.8} rx={6.5}
            style={{ ['--dx' as string]: `${b.dx}px`, ['--dy' as string]: `${b.dy}px`, animationDelay: `${b.delay}s` }} />
        ))}
      </g>
    </svg>
  )
}

const logoMotion = {
  '@keyframes bqDrift': { '0%, 100%': { transform: 'translate(0, 0)' }, '45%': { transform: 'translate(var(--dx), var(--dy))' }, '70%': { transform: 'translate(calc(var(--dx) * -0.15), calc(var(--dy) * -0.15))' } },
  '& .bq-goo': { display: 'none' },
  '@media (hover: hover) and (prefers-reduced-motion: no-preference)': {
    '&:hover .bq-still': { display: 'none' },
    '&:hover .bq-goo': { display: 'inline' },
    '&:hover .bq-block': { animation: 'bqDrift 1.5s cubic-bezier(.6,0,.3,1) infinite' },
  },
} as const

// Mark + wordmark, as shown in the nav and footer.
export function Wordmark({ size = 26, color = t.color.text }: { size?: number; color?: string }) {
  return (
    <Box className="bq-logo" sx={{ display: 'inline-flex', alignItems: 'center', gap: `${Math.round(size * 0.35)}px`, color, ...logoMotion }}>
      <AnimatedMark size={Math.round(size * 0.92)} color={color} />
      <Box component="span" className="notranslate" translate="no" sx={{ fontFamily: '"Source Sans 3 Variable", "Source Sans 3", -apple-system, system-ui, sans-serif', fontWeight: 600, fontSize: size, lineHeight: 1, letterSpacing: '-0.025em', color, whiteSpace: 'nowrap' }}>
        {BRAND.name}
      </Box>
    </Box>
  )
}
