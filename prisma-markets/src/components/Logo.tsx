import '@fontsource-variable/source-sans-3'
import { Box } from '@mui/material'
import { BRAND, t } from '../theme/tokens'
import { pub } from '../lib/base'
import { useId } from 'react'
import { MARK_PARTS, MARK_PATH } from './logoPath'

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

// The mark in pieces with a gooey filter: on hover of the parent .bq-logo the outer blocks are drawn into the
// centre and released again, melting into the body as they meet.
function AnimatedMark({ size, color }: { size: number; color: string }) {
  const id = 'goo' + useId().replace(/:/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill={color} aria-hidden className="bq-mark" style={{ display: 'block', flexShrink: 0, overflow: 'visible', ['--goo' as string]: `url(#${id})` }}>
      <defs>
        <filter id={id} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="b" />
          <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
        </filter>
      </defs>
      <g className="bq-goo">
        <path className="bq-body" d={MARK_PARTS.body} fillRule="evenodd" />
        <path className="bq-top" d={MARK_PARTS.top} />
        <path className="bq-left" d={MARK_PARTS.left} />
        <path className="bq-right" d={MARK_PARTS.right} />
      </g>
    </svg>
  )
}

const ease = 'cubic-bezier(.65,0,.3,1)'
const logoMotion = {
  '@keyframes bqTop': { '0%, 100%': { transform: 'translate(0, 0)' }, '42%': { transform: 'translate(0, 30px)' }, '62%': { transform: 'translate(0, -4px)' } },
  '@keyframes bqLeft': { '0%, 100%': { transform: 'translate(0, 0)' }, '42%': { transform: 'translate(30px, 0)' }, '62%': { transform: 'translate(-4px, 0)' } },
  '@keyframes bqRight': { '0%, 100%': { transform: 'translate(0, 0)' }, '42%': { transform: 'translate(-30px, 0)' }, '62%': { transform: 'translate(4px, 0)' } },
  '@keyframes bqBody': { '0%, 100%': { transform: 'rotate(0deg) scale(1)' }, '42%': { transform: 'rotate(45deg) scale(.8)' }, '62%': { transform: 'rotate(40deg) scale(1.04)' }, '80%': { transform: 'rotate(0deg) scale(1)' } },
  '& .bq-body': { transformOrigin: '50px 49px' },
  '@media (hover: hover) and (prefers-reduced-motion: no-preference)': {
    '&:hover .bq-goo': { filter: 'var(--goo)' },
    '&:hover .bq-top': { animation: `bqTop 1.6s ${ease} infinite` },
    '&:hover .bq-left': { animation: `bqLeft 1.6s ${ease} infinite` },
    '&:hover .bq-right': { animation: `bqRight 1.6s ${ease} infinite` },
    '&:hover .bq-body': { animation: `bqBody 1.6s ${ease} infinite` },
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
