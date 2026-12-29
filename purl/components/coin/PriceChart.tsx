'use client'
import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CandlestickSeries, ColorType, CrosshairMode, HistogramSeries, createChart, type IChartApi, type ISeriesApi, type UTCTimestamp } from 'lightweight-charts'
import { useLang } from '@/lib/i18n'
import { fmtAmount, fmtPrice } from '@/lib/format'
import type { Trade } from './SwapPanel'
import { Avatar } from '../community/Avatar'

type Candle = { t: number; o: number; h: number; l: number; c: number; v: number }
const TFS = ['1m', '5m', '15m', '1h', '4h', '1d'] as const
type Tf = (typeof TFS)[number]
const UP = '#22c55e', DOWN = '#ef4444'

const TF_SEC: Record<string, number> = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 }
const precisionFor = (p: number) => (p >= 1000 ? 2 : p >= 1 ? 4 : Math.min(12, Math.max(4, Math.ceil(-Math.log10(p)) + 4)))

export function PriceChart({ pool, token, symbol, trades = [], image }: { pool: string; token: 'base' | 'quote'; symbol: string; trades?: Trade[]; image?: string | null }) {
  const { L } = useLang()
  const [tf, setTf] = useState<Tf>('15m')
  const [type, setType] = useState<'candles' | 'line'>('candles')
  const box = useRef<HTMLDivElement>(null)
  const chart = useRef<IChartApi | null>(null)
  const candles = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const vol = useRef<ISeriesApi<'Histogram'> | null>(null)
  const [hover, setHover] = useState<Candle | null>(null)
  const [, redraw] = useState(0)

  const q = useQuery({
    queryKey: ['ohlcv', pool, tf, token],
    queryFn: async () => {
      const r = await fetch(`/api/ohlcv?pool=${pool}&tf=${tf}&token=${token}`)
      if (!r.ok) throw new Error(String(r.status))
      return (await r.json()).candles as Candle[]
    },
    refetchInterval: (qq) => (qq.state.status === 'error' ? 8_000 : tf === '1m' || tf === '5m' ? 20_000 : 60_000),
    retry: 4,
    retryDelay: (n) => 2_000 * (n + 1),
    placeholderData: (p) => p,
  })

  useEffect(() => {
    const el = box.current
    if (!el) return
    const css = getComputedStyle(document.documentElement)
    const rgb = (v: string, a = 1) => `rgba(${css.getPropertyValue(v).trim().split(/\s+/).join(',')},${a})`
    const c = createChart(el, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: rgb('--mute'), fontFamily: 'Inter Variable, system-ui, sans-serif', fontSize: 11, attributionLogo: true },
      grid: { vertLines: { color: rgb('--cream', 0.04) }, horzLines: { color: rgb('--cream', 0.04) } },
      rightPriceScale: { borderColor: rgb('--cream', 0.08) },
      timeScale: { borderColor: rgb('--cream', 0.08), timeVisible: true, secondsVisible: false, rightOffset: 6 },
      crosshair: { mode: CrosshairMode.Normal, vertLine: { color: rgb('--cream', 0.25), labelBackgroundColor: rgb('--ink4') }, horzLine: { color: rgb('--cream', 0.25), labelBackgroundColor: rgb('--ink4') } },
    })
    candles.current = c.addSeries(CandlestickSeries, { upColor: UP, downColor: DOWN, borderUpColor: UP, borderDownColor: DOWN, wickUpColor: UP, wickDownColor: DOWN })
    vol.current = c.addSeries(HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: 'vol', lastValueVisible: false, priceLineVisible: false })
    c.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } })
    candles.current.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: 0.22 } })
    c.subscribeCrosshairMove((p) => {
      const d = p.time ? (p.seriesData.get(candles.current!) as any) : null
      const v = p.time ? (p.seriesData.get(vol.current!) as any) : null
      setHover(d ? { t: Number(p.time), o: d.open, h: d.high, l: d.low, c: d.close, v: v?.value ?? 0 } : null)
    })
    c.timeScale().subscribeVisibleLogicalRangeChange(() => redraw((n) => n + 1))
    const ro = new ResizeObserver(() => redraw((n) => n + 1))
    ro.observe(el)
    chart.current = c
    return () => {
      ro.disconnect()
      c.remove()
      chart.current = null
    }
  }, [])

  const data = q.data ?? []
  const last = data[data.length - 1]
  useEffect(() => {
    if (!candles.current || !vol.current) return
    const prec = precisionFor(last?.c ?? 1)
    candles.current.applyOptions({
      priceFormat: { type: 'price', precision: prec, minMove: 10 ** -prec },
      ...(type === 'line'
        ? { upColor: 'transparent', downColor: 'transparent', borderUpColor: '#d4d6db', borderDownColor: '#d4d6db', wickUpColor: 'transparent', wickDownColor: 'transparent' }
        : { upColor: UP, downColor: DOWN, borderUpColor: UP, borderDownColor: DOWN, wickUpColor: UP, wickDownColor: DOWN }),
    })
    candles.current.setData(data.map((d) => ({ time: d.t as UTCTimestamp, open: type === 'line' ? d.c : d.o, high: type === 'line' ? d.c : d.h, low: type === 'line' ? d.c : d.l, close: d.c })))
    vol.current.setData(data.map((d) => ({ time: d.t as UTCTimestamp, value: d.v, color: d.c >= d.o ? 'rgba(34,197,94,0.35)' : 'rgba(239,68,68,0.35)' })))
  }, [data, type, last?.c])
  useEffect(() => {
    chart.current?.timeScale().fitContent()
  }, [pool, tf, q.data === undefined])

  const shown = hover ?? last
  const up = shown ? shown.c >= shown.o : true
  return (
    <div className="card flex h-full flex-col overflow-hidden p-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2.5">
        <div className="flex items-center gap-0.5">
          {TFS.map((t) => (
            <button key={t} onClick={() => setTf(t)} className={`rounded-md px-2 py-1 text-[12px] font-medium transition-colors ${tf === t ? 'bg-white/[0.08] text-cream' : 'text-mute hover:text-cream'}`}>
              {t === '1d' ? '1D' : t}
            </button>
          ))}
        </div>
        <span className="h-4 w-px bg-line" />
        <div className="flex items-center gap-0.5">
          {(['candles', 'line'] as const).map((k) => (
            <button key={k} onClick={() => setType(k)} title={k === 'candles' ? L('Candles', '蜡烛图') : L('Line', '折线')} className={`rounded-md p-1.5 transition-colors ${type === k ? 'bg-white/[0.08] text-cream' : 'text-mute hover:text-cream'}`}>
              {k === 'candles' ? (
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="M4 2v12M12 3v10" /><rect x="2.5" y="5" width="3" height="5" fill="currentColor" /><rect x="10.5" y="6" width="3" height="4" /></svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M1.5 12l4-4.5 3 2.5 6-7" /></svg>
              )}
            </button>
          ))}
        </div>
        {shown && (
          <div className="num ml-auto flex flex-wrap gap-x-3 text-[11.5px] text-mute">
            <span className="font-medium text-cream">{symbol}/USD</span>
            {(['o', 'h', 'l', 'c'] as const).map((k) => (
              <span key={k}>
                {k.toUpperCase()} <span className={up ? 'text-[#4ade80]' : 'text-ember-soft'}>{fmtPrice(shown[k])}</span>
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="relative min-h-[380px] flex-1">
        <div ref={box} className="absolute inset-0" />
        <TradeMarks trades={trades} data={data} tf={tf} chart={chart.current} series={candles.current} symbol={symbol} image={image} />
        {(q.isLoading || (q.isFetching && !data.length)) && <div className="absolute inset-0 grid place-items-center text-[12px] text-mute">{L('Loading candles…', '正在加载K线…')}</div>}
        {!q.isLoading && !q.isFetching && !data.length && (
          <div className="absolute inset-0 grid place-items-center text-[12px] text-mute">{q.isError ? L('Chart data is busy, retrying in a few seconds…', '图表数据繁忙，几秒后自动重试…') : L('No trades in this window yet.', '该时间段暂无交易。')}</div>
        )}
      </div>
    </div>
  )
}

function TradeMarks({ trades, data, tf, chart, series, symbol, image }: { trades: Trade[]; data: Candle[]; tf: string; chart: IChartApi | null; series: ISeriesApi<'Candlestick'> | null; symbol: string; image?: string | null }) {
  const { L } = useLang()
  if (!chart || !series || !data.length || !trades.length) return null
  const step = TF_SEC[tf]
  const groups = new Map<string, Trade[]>()
  for (const t of trades) {
    const bucket = Math.floor(t.t / step) * step
    if (bucket < data[0].t) continue
    const k = `${bucket}:${t.side}`
    if (bucket > data[data.length - 1].t + step) continue
    groups.set(k, [...(groups.get(k) ?? []), t])
  }
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {[...groups.entries()].map(([k, g]) => {
        const [bucket, side] = k.split(':')
        const candle = data.find((d) => d.t === Number(bucket)) ?? data[data.length - 1]
        const x = chart.timeScale().timeToCoordinate(candle.t as UTCTimestamp)
        const yp = side === 'buy' ? candle.l : candle.h
        const y = series.priceToCoordinate(yp)
        if (x == null || y == null) return null
        const buy = side === 'buy'
        const amt = g.reduce((s, t) => s + t.amount, 0), paid = g.reduce((s, t) => s + t.paid, 0)
        return (
          <div key={k} className="group pointer-events-auto absolute" style={{ left: x - 13, top: buy ? y + 8 : y - 34 }}>
            <div className={`relative h-[28px] w-[28px] rounded-full border-2 bg-ink shadow-[0_0_12px_rgba(0,0,0,0.6)] ${buy ? 'border-[#22c55e]' : 'border-[#ef4444]'}`}>
              {g[0].address ? (
                <Avatar src={g[0].avatar} seed={g[0].address} size={24} className="rounded-full" />
              ) : image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image} alt="" className="h-full w-full rounded-full object-cover" />
              ) : null}
              <span className={`absolute -bottom-1.5 -right-1.5 grid h-[14px] min-w-[14px] place-items-center rounded-full px-[3px] text-[8.5px] font-bold text-black ${buy ? 'bg-[#4ade80]' : 'bg-[#f87171]'}`}>
                {g.length > 1 ? g.length : buy ? 'B' : 'S'}
              </span>
            </div>
            <div className="invisible absolute left-1/2 top-full z-10 mt-1.5 w-max -translate-x-1/2 rounded-lg border border-line bg-ink-2 px-2.5 py-1.5 text-[11px] text-cream shadow-xl group-hover:visible">
              {g.length === 1 && g[0].name && <span className="font-semibold">{g[0].name} </span>}
              <span className={buy ? 'text-[#4ade80]' : 'text-[#f87171]'}>{buy ? L('bought', '买入') : L('sold', '卖出')}</span> {fmtAmount(amt, 4)} {symbol}
              {g.length > 1 && <span className="text-mute"> · {g.length} {L('trades', '笔')}</span>}
              <span className="text-mute"> · {fmtAmount(paid, 4)} {g[0].paySym}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
