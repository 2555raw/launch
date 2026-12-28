import { LOGO_PATH } from './LogoPath'
import { KeyCap } from './KeyCap'

export { LOGO_PATH }

export function LogoMark({ size = 22, className = '', color = 'currentColor', title }: { size?: number; className?: string; color?: string; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="-0.5 -0.5 12 12" className={className} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title} shapeRendering="crispEdges">
      <path d={LOGO_PATH} fill={color} />
    </svg>
  )
}

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <KeyCap size={26} className="-my-1 drop-shadow-[0_4px_10px_rgba(232,134,46,.35)]" />
      <span className="text-[15px] font-semibold tracking-[-0.04em] text-cream">PURL</span>
    </span>
  )
}
