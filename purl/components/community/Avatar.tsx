import { KnitAvatar } from '../Knit'

/** A wallet's profile picture, or its generated knit avatar when it has none. */
export function Avatar({ src, seed, size = 36, className = '' }: { src?: string | null; seed: string; size?: number; className?: string }) {
  if (src)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" width={size} height={size} className={`shrink-0 object-cover ${className}`} style={{ width: size, height: size }} />
  return <KnitAvatar seed={seed} size={size} className={className} />
}
