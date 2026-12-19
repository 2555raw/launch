import { Box, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { Container } from '../components/ui'
import { BlueField } from '../components/BlueField'
import { currentLang } from '../lib/translate'
import { GOLD, OIL, Pixels, SILVER } from '../components/PixelSprite'

const line = 'rgba(255,255,255,.22)'
const COMMODITIES = `/assets?category=${encodeURIComponent('Commodities')}`

const ITEMS = [
  { sprite: GOLD, en: 'Gold', zh: '黄金', size: { xs: 84, md: 150 } },
  { sprite: SILVER, en: 'Silver', zh: '白银', size: { xs: 84, md: 150 } },
  { sprite: OIL, en: 'Oil', zh: '原油', size: { xs: 56, md: 100 } },
]

// Closing panel: a blue field with white grid lines and three commodities, each a way into the commodities list.
export function CtaPanel() {
  const zh = currentLang() === 'zh'
  return (
    <Container sx={{ py: { xs: 6, md: 10 } }}>
      <Box sx={{ position: 'relative', overflow: 'hidden', borderRadius: { xs: '16px', md: '20px' }, border: 'none', minHeight: { xs: 260, md: 420 }, display: 'grid', placeItems: 'center', py: { xs: 4, md: 6 } }}>
        <BlueField lines={false} />
        <Box aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {['19%', '28%', '84%'].map((x) => (
            <Box key={x} sx={{ position: 'absolute', top: 0, bottom: 0, left: x, borderLeft: `1px solid ${line}`, display: { xs: x === '28%' ? 'none' : 'block', md: 'block' } }} />
          ))}
          <Box sx={{ position: 'absolute', left: 0, right: 0, top: '61%', borderTop: `1px solid ${line}` }} />
        </Box>
        <Box sx={{ position: 'relative', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: { xs: 2, sm: 5, md: 9 }, flexWrap: 'wrap', px: 2 }}>
          {ITEMS.map((it) => (
            <Box key={it.en} component={Link} to={COMMODITIES} aria-label={`${it.en}: see all commodities`} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: { xs: 1.5, md: 2.5 }, textDecoration: 'none', color: '#FFFFFF', borderRadius: '16px', p: { xs: 1, md: 2 }, transition: 'transform .25s, background .25s', '& svg': { width: it.size }, '&:hover, &:focus-visible': { transform: 'translateY(-6px)', background: 'rgba(255,255,255,.1)', outline: 'none' } }}>
              <Pixels sprite={it.sprite} />
              {zh ? (
                <Typography component="span" className="notranslate" translate="no" lang="zh-CN" sx={{ fontSize: { xs: 15, md: 20 }, fontWeight: 600 }}>{it.zh}</Typography>
              ) : (
                <Typography component="span" sx={{ fontSize: { xs: 15, md: 20 }, fontWeight: 600, letterSpacing: '-0.02em' }}>{it.en}</Typography>
              )}
            </Box>
          ))}
        </Box>
      </Box>
    </Container>
  )
}
