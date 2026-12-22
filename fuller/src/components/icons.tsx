import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number; strokeWidth?: number }

function Base({ size = 20, strokeWidth = 2, children, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...rest}>
      {children}
    </svg>
  )
}

export const CloseIcon = (p: IconProps) => <Base {...p}><path d="M6 6l12 12M18 6L6 18" /></Base>
export const ChevronDownIcon = (p: IconProps) => <Base {...p}><path d="M6 9l6 6 6-6" /></Base>
export const SearchIcon = (p: IconProps) => <Base {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Base>
export const BookIcon = (p: IconProps) => <Base {...p}><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z" /></Base>
export const CheckIcon = (p: IconProps) => <Base {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Base>
export const ArrowRightIcon = (p: IconProps) => <Base {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Base>
export const CopyIcon = (p: IconProps) => <Base {...p}><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h8" /></Base>
export const RocketIcon = (p: IconProps) => <Base {...p}><path d="M9 15l-3-3c1-4 4.5-8 11-9 .8 0 1.2.4 1.2 1.2-1 6.5-5 10-9.2 10.8z" /><path d="M6 12l-3 .5 2.5-4H9M12 18l-.5 3 4-2.5V15M6.5 17.5c-1.2 1.2-1.5 3.5-1.5 3.5s2.3-.3 3.5-1.5" /></Base>
export const TrendIcon = (p: IconProps) => <Base {...p}><path d="M3 17l6-6 4 4 8-8M15 7h6v6" /></Base>
export const BarsIcon = (p: IconProps) => <Base {...p}><path d="M3 20h18M7 16V9M12 16V4M17 16v-5" /></Base>
export const WalletIcon = (p: IconProps) => <Base {...p}><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M16 12h.01M3 10h18" /></Base>
export const DownloadIcon = (p: IconProps) => <Base {...p}><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" /></Base>
export const BellIcon = (p: IconProps) => <Base {...p}><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></Base>
export const SwapIcon = (p: IconProps) => <Base {...p}><path d="M7 4v14M3.5 14.5 7 18l3.5-3.5M17 20V6M13.5 9.5 17 6l3.5 3.5" /></Base>
export const BridgeIcon = (p: IconProps) => <Base {...p}><path d="M3 16h18M5 16v4M19 16v4M3 16c3-6 15-6 18 0M9 12.5V16M15 12.5V16" /></Base>
export const SendIcon = (p: IconProps) => <Base {...p}><path d="M4 12 20 4l-6 16-3-7-7-1Z" /><path d="m11 13 4-4" /></Base>
export const XLogo = ({ size = 14 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden style={{ flexShrink: 0 }}><path d="M18.9 1.2h3.7l-8 9.2L24 22.8h-7.4l-5.8-7.6-6.6 7.6H.5l8.6-9.8L0 1.2h7.6l5.2 6.9zm-1.300 19.500h2L6.500 3.200H4.300z" /></svg>
export const ShieldIcon = (p: IconProps) => <Base {...p}><path d="M12 3l7 2.6v5.6c0 4.4-3 7.8-7 9-4-1.2-7-4.6-7-9V5.6z" /><path d="M9 12l2 2 4-4" /></Base>
export const DocIcon = (p: IconProps) => <Base {...p}><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4M10 12h5M10 16h5" /></Base>
