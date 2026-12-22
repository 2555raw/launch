// A company's price chart with broker-style ranges (1D to 5Y), as a line or candles. Used on the trade page and when buying a share.
import { useState } from 'react'
import { Box } from '@mui/material'
import { t } from '../theme/tokens'
import { Pct } from './ui'
import { T, tr } from '../lib/i18n'
import { PerpChart } from './PerpChart'
import { price } from '../lib/perpFormat'
import { usePerpCandles, type Interval, type PerpMarket } from '../lib/aster'

const num = { fontVariantNumeric: 'tabular-nums' } as const
const seg = (on: boolean) => ({ all: 'unset', boxSizing: 'border-box', cursor: 'pointer', px: 1.5, height: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', fontSize: 13, fontWeight: 500, color: on ? t.color.text : t.color.textMuted, background: on ? t.color.active : 'transparent', '&:hover': { color: t.color.text }, '&:focus-visible': { outline: `2px solid ${t.color.accent}` } }) as const

// Ranges as on a broker's chart; each maps to the candle size that gives about two hundred points.
const RANGES: [string, Interval, number][] = [['1D', '5m', 288], ['1W', '1h', 168], ['1M', '4h', 180], ['6M', '1d', 183], ['1Y', '1d', 365], ['5Y', '1w', 260]]

export function ChartPanel({ m, height = { xs: 320, md: 'clamp(380px, calc(100dvh - 330px), 620px)' } }: { m: PerpMarket; height?: object | number }) {
  const [r, setR] = useState(0)
  const [candles, setCandles] = useState(false)
  const [label, iv, limit] = RANGES[r]
  const q = usePerpCandles(m.symbol, iv, limit)
  const bars = q.data ?? []
  const first = bars[0]?.open, last = bars.at(-1)
  const change = first && last ? (last.close / first - 1) * 100 : undefined
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <Box sx={{ ...num, display: 'flex', justifyContent: 'space-between', gap: 2, fontSize: 13, color: t.color.textMuted, mb: 1 }}>
        <span>{last ? new Date(last.time * 1000).toLocaleString(tr('en-US', 'zh-CN'), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''}</span>
        <span>{last && <>{price(last.close)} <Pct v={change} /> {label}</>}</span>
      </Box>
      <Box sx={{ position: 'relative', height }}>
        <PerpChart bars={bars} line={!candles} intraday={r < 3} fitKey={`${m.symbol}-${r}`} fit label={`${m.name} mark price, ${label}`} />
        {!bars.length && <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 14, color: t.color.textMuted, zIndex: 3 }}>{q.isError ? <T en="The chart is not loading right now." zh="暂时无法加载图表。" /> : <T en="Loading the chart…" zh="正在加载图表…" />}</Box>}
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 1, mt: 1, pt: 1, borderTop: `1px solid ${t.color.border}` }}>
        <Box role="group" aria-label={tr('Range', '时间范围')} sx={{ display: 'flex' }}>{RANGES.map(([x], i) => <Box key={x} component="button" type="button" aria-pressed={i === r} onClick={() => setR(i)} sx={{ ...seg(i === r), px: { xs: 1.1, sm: 1.5 } }}>{x}</Box>)}</Box>
        <Box component="button" type="button" aria-pressed={candles} onClick={() => setCandles((c) => !c)} sx={seg(candles)}><T en="Candles" zh="K线" /></Box>
      </Box>
    </Box>
  )
}

