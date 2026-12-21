// Candles for the trade page, drawn with TradingView's Lightweight Charts (Apache-2.0), in the site's colours.
import { useEffect, useRef } from 'react'
import { Box } from '@mui/material'
import { ZOOM } from '../theme/tokens'
// The page is zoomed on wide screens; the chart undoes it so the crosshair stays under the pointer.
import { CandlestickSeries, ColorType, LineSeries, createChart, type IChartApi, type ISeriesApi, type UTCTimestamp } from 'lightweight-charts'

export type Bar = { time: number; open: number; high: number; low: number; close: number }
const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim()

export function PerpChart({ bars, line, intraday, fitKey, label, fit = false }: { bars: Bar[]; line: boolean; intraday: boolean; fitKey: string; label: string; fit?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const chart = useRef<IChartApi | null>(null)
  const series = useRef<ISeriesApi<'Candlestick'> | ISeriesApi<'Line'> | null>(null)
  const fitted = useRef('')

  useEffect(() => {
    const c = createChart(box.current!, { autoSize: true, layout: { background: { type: ColorType.Solid, color: 'transparent' }, fontFamily: 'Geist, system-ui, sans-serif', fontSize: 12 }, timeScale: { rightOffset: 6 }, handleScroll: { vertTouchDrag: false } })
    chart.current = c
    const paint = () => {
      const ink = css('--ink') || '255,255,255', grid = `rgba(${ink},.06)`
      c.applyOptions({ layout: { textColor: `rgba(${ink},.6)` }, grid: { vertLines: { color: grid }, horzLines: { color: grid } }, rightPriceScale: { borderColor: `rgba(${ink},.1)` }, timeScale: { borderColor: `rgba(${ink},.1)` } })
    }
    paint()
    return () => { c.remove(); chart.current = null; series.current = null }
  }, [])

  useEffect(() => { chart.current?.applyOptions({ timeScale: { timeVisible: intraday } }) }, [intraday])

  useEffect(() => {
    const c = chart.current
    if (!c) return
    if (series.current) c.removeSeries(series.current)
    const up = css('--c-up') || '#4ADE80', down = css('--c-red') || '#F87171'
    series.current = line ? c.addSeries(LineSeries, { color: css('--c-accent') || '#E08E88', lineWidth: 2 }) : c.addSeries(CandlestickSeries, { upColor: up, downColor: down, wickUpColor: up, wickDownColor: down, borderVisible: false })
    fitted.current = ''
  }, [line])

  useEffect(() => {
    const s = series.current
    if (!s || !bars.length) return
    if (line) (s as ISeriesApi<'Line'>).setData(bars.map((b) => ({ time: b.time as UTCTimestamp, value: b.close })))
    else (s as ISeriesApi<'Candlestick'>).setData(bars.map((b) => ({ ...b, time: b.time as UTCTimestamp })))
    // Refreshes keep the reader's zoom; a new market or interval shows its latest stretch.
    if (fitted.current !== fitKey) { const ts = chart.current?.timeScale(); if (fit) ts?.fitContent(); else ts?.setVisibleLogicalRange({ from: bars.length - 130, to: bars.length + 5 }); fitted.current = fitKey }
  }, [bars, line, fitKey, fit])

  return <Box ref={box} role="img" aria-label={label} sx={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', '@media (min-width:900px)': { zoom: 1 / ZOOM } }} />
}
