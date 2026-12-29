/** The mark: an F made of three bars, each joined to the stem by a slanted step. */
export function LogoMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="-20 -72 646 646" className={className} aria-hidden="true" fill="currentColor">
      <path d="M0 133L72 133Q98 133 118 116L238 17Q258 0 284 0L606 0L606 147L198 147Q172 147 152 164L0 292ZM0 311L82 311Q108 311 128 294L242 198Q262 181 288 181L461 181L461 324L202 324Q176 324 156 341L0 472ZM0 488L86 488Q112 488 132 471L239 376Q259 359 285 359L319 359L319 503L0 503Z" />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold tracking-[-0.02em] ${className}`}>
      <LogoMark className="h-[20px] w-[20px]" />
      <span>Forgotn</span>
    </span>
  );
}
