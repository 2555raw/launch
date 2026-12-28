// The PURL mark: the knit star alone, no background. It takes the text colour (white on dark).
import { LOGO_PATH } from './LogoPath'

export function KeyCap({ size = 28, className = '', title }: { size?: number; className?: string; title?: string; tone?: 'orange' | 'violet' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-1.5 -1.5 14 14"
      className={`text-cream ${className}`}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      shapeRendering="crispEdges"
    >
      <path d={LOGO_PATH} fill="currentColor" />
    </svg>
  )
}
