import { Box } from '@mui/material'

// Pixel sprites drawn for Baoqi: one character per pixel, '.' is transparent.
export type Sprite = { rows: string[]; palette: Record<string, string> }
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
export const GOLD: Sprite = { rows: INGOT, palette: { o: '#6B3F00', h: '#FFF3B0', l: '#FFD447', m: '#F2B705', d: '#B87900' } }
export const SILVER: Sprite = { rows: INGOT, palette: { o: '#3A3D44', h: '#FFFFFF', l: '#E3E6EB', m: '#B9BEC7', d: '#7E848F' } }
export const OIL: Sprite = {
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

export function Pixels({ sprite, small }: { sprite: Sprite; small?: boolean }) {
  const w = sprite.rows[0].length
  const h = sprite.rows.length
  return (
    <Box component="svg" viewBox={`0 0 ${w} ${h}`} aria-hidden sx={{ display: 'block', height: 'auto', shapeRendering: 'crispEdges', filter: small ? 'none' : 'drop-shadow(0 10px 14px rgba(40,22,12,.35))', ...(small && { width: 14, height: 14, objectFit: 'contain' }) }}>
      {sprite.rows.flatMap((row, y) => [...row].map((c, x) => (c === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={sprite.palette[c]} />)))}
    </Box>
  )
}

