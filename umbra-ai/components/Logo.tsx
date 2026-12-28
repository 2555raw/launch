export function LogoMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <mask id="umbra-cut">
          <rect width="24" height="24" fill="white" />
          <circle cx="15.2" cy="9.6" r="7.4" fill="black" />
        </mask>
      </defs>
      <circle cx="12" cy="12" r="9" fill="currentColor" mask="url(#umbra-cut)" />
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
