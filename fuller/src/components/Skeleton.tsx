import { Box } from '@mui/material'
import { gutter, t } from '../theme/tokens'
export const Sk = ({ w = 64, h = '.9em' }: { w?: number | string; h?: number | string }) => <Box component="span" aria-hidden sx={{ display: 'inline-block', verticalAlign: 'middle', width: w, height: h, borderRadius: '6px', background: t.color.tile }} />
export const PageSkeleton = () => <Box aria-busy="true" sx={{ px: gutter, pt: 7, minHeight: '70dvh', display: 'grid', gap: 2, alignContent: 'start' }}><Sk w="min(480px,80%)" h={52} /><Sk w="min(360px,60%)" h={20} /></Box>
