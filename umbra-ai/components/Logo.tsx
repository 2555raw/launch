/**
 * The mark: an F cut into three slanted pieces. Drawn on an 80 x 68 grid;
 * the gaps between the pieces run at the same angle.
 */
export function LogoMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="-2 -8 84 84" className={className} aria-hidden="true" fill="currentColor">
      <path d="M0 17H19L32 0H80V19H31L0 40Z" />
      <path d="M31 23H62V43H31L0 64V44Z" />
      <path d="M31 47H43V67H1.5Z" />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold tracking-[-0.02em] ${className}`}>
      <LogoMark className="h-[18px] w-[18px]" />
      <span>Umbra</span>
    </span>
  );
}
