// The VEILORA mark: a V seen through horizontal slats, a veil. It reads as a chart's bars, a hash's
// lines and a blind half drawn, which is the product: trading, cryptography, privacy.
import { useId } from 'react';

export function LogoMark({ size = 28, tile = false, color }: { size?: number; tile?: boolean; color?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb8d0" />
          <stop offset="1" stopColor="#f28cb2" />
        </linearGradient>
        <clipPath id={`v${id}`}>
          <path d="M8 12h15l9 23 9-23h15L39 54H25z" />
        </clipPath>
      </defs>
      {tile && <rect width="64" height="64" rx="16" fill="#1a1014" />}
      <g clipPath={`url(#v${id})`} fill={color ?? `url(#g${id})`}>
        <rect x="0" y="12" width="64" height="5" />
        <rect x="0" y="20.5" width="64" height="5" />
        <rect x="0" y="29" width="64" height="5" />
        <rect x="0" y="37.5" width="64" height="5" />
        <rect x="0" y="46" width="64" height="8" />
      </g>
    </svg>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="logo">
      <LogoMark size={size} />
      <span className="logo-word">VEILORA</span>
    </span>
  );
}
