import { Box, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { Container } from '../components/ui'
import { currentLang } from '../lib/translate'

const line = 'rgba(255,255,255,.22)'
const COMMODITIES = `/assets?category=${encodeURIComponent('Commodities')}`

// Pixel sprites drawn for Rodra: one character per pixel, '.' is transparent.
type Sprite = { rows: string[]; palette: Record<string, string> }
const INGOT = [
  '.....ooooooooooo..',
  '....ohhhhhhhhhhlo.',
  '...ohllllllllllmo.',
  '..ohllllllllllmmdo',
  '.ooooooooooooomddo',
  '.ommmmmmmmmmmmoddo',
  '.omllmmmmmmmmmodo.',
  '.ommmmmmmmmmmmoo..',
  '.oddddddddddddo...',
  '.oooooooooooooo...',
]
const GOLD: Sprite = { rows: INGOT, palette: { o: '#6B3F00', h: '#FFF3B0', l: '#FFD447', m: '#F2B705', d: '#B87900' } }
const SILVER: Sprite = { rows: INGOT, palette: { o: '#3A3D44', h: '#FFFFFF', l: '#E3E6EB', m: '#B9BEC7', d: '#7E848F' } }
const OIL: Sprite = {
  rows: [
    '..oooooo..ooo.',
    '..ol..lo..ogo.',
    '.oollllooooggo',
    'ohlllllllllldo',
    'ohlmmmmmmmmldo',
    'ohlmdmmmmdmldo',
    'ohlmmdmmdmmldo',
    'ohlmmmddmmmldo',
    'ohlmmmddmmmldo',
    'ohlmmdmmdmmldo',
    'ohlmdmmmmdmldo',
    'ohlmmmmmmmmldo',
    'ohlllllllllldo',
    'oddddddddddddo',
    '.oooooooooooo.',
  ],
  palette: { o: '#3B0B0B', h: '#F08A7A', l: '#D2473A', m: '#B02222', d: '#741313', g: '#9AA0A8' },
}

function Pixels({ sprite }: { sprite: Sprite }) {
  const w = sprite.rows[0].length
  const h = sprite.rows.length
  return (
    <Box component="svg" viewBox={`0 0 ${w} ${h}`} aria-hidden sx={{ display: 'block', height: 'auto', shapeRendering: 'crispEdges', filter: 'drop-shadow(0 10px 14px rgba(5,15,60,.35))' }}>
      {sprite.rows.flatMap((row, y) => [...row].map((c, x) => (c === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={sprite.palette[c]} />)))}
    </Box>
  )
}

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
      <Box sx={{ position: 'relative', overflow: 'hidden', borderRadius: { xs: '16px', md: '20px' }, background: '#1346E7', border: '1px solid #1346E7', minHeight: { xs: 260, md: 420 }, display: 'grid', placeItems: 'center', py: { xs: 4, md: 6 } }}>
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
