// Loading placeholders: a shimmering bar sized like the text it stands in for, and a page-shaped
// placeholder shown while a route's code loads.
import { Box } from '@mui/material'
import { t } from '../theme/tokens'

const shimmer = {
  display: 'inline-block',
  verticalAlign: 'middle',
  borderRadius: '6px',
  background: 'linear-gradient(90deg, rgba(255,255,255,.05) 0%, rgba(255,255,255,.11) 50%, rgba(255,255,255,.05) 100%)',
  backgroundSize: '200% 100%',
  animation: 'sk-shimmer 1.4s ease-in-out infinite',
  '@keyframes sk-shimmer': { '0%': { backgroundPosition: '100% 0' }, '100%': { backgroundPosition: '-100% 0' } },
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
} as const

export function Sk({ w = 64, h = '0.9em' }: { w?: number | string; h?: number | string }) {
  return <Box component="span" aria-hidden sx={{ ...shimmer, width: w, height: h }} />
}

export function PageSkeleton() {
  return (
    <Box aria-busy="true" aria-label="Loading" sx={{ maxWidth: t.layout.maxWidth, mx: 'auto', px: t.layout.gutter, boxSizing: 'content-box', pt: { xs: 5, md: 9 }, minHeight: '60dvh' }}>
      <Sk w={110} h={28} />
      <Box sx={{ mt: 3 }}>
        <Sk w="min(520px, 80%)" h={52} />
      </Box>
      <Box sx={{ mt: 2 }}>
        <Sk w="min(380px, 60%)" h={20} />
      </Box>
      <Box sx={{ mt: 6, display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 2 }}>
        {[0, 1, 2].map((i) => (
          <Box key={i} sx={{ ...shimmer, display: 'block', height: 160, borderRadius: '16px' }} />
        ))}
      </Box>
    </Box>
  )
}
