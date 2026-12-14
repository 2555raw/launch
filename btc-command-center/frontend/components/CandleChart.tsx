"use client";
import { useEffect, useRef, useState } from "react";
import { CandlestickSeries, ColorType, HistogramSeries, LineSeries, createChart, type IChartApi, type ISeriesApi,
  type UTCTimestamp } from "lightweight-charts";
import { api } from "@/lib/api";

const TFS = ["1m", "5m", "15m", "1h", "4h", "1d", "1w", "1M"] as const;
type Candle = { ts: number; open: number; high: number; low: number; close: number; volume: number; confirm: boolean };

function ema(v: number[], n: number) {
  const out: (number | null)[] = [];
  const a = 2 / (n + 1);
  let e: number | null = null;
  v.forEach((x, i) => {
    e = e == null ? x : a * x + (1 - a) * e;
    out.push(i >= n - 1 ? e : null);
  });
  return out;
}

export function CandleChart({ levels = [] }: { levels?: { price: number; color: string; title: string }[] }) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<{ c: ISeriesApi<"Candlestick">; v: ISeriesApi<"Histogram">; e: ISeriesApi<"Line">[] } | null>(null);
  const lines = useRef<ReturnType<ISeriesApi<"Candlestick">["createPriceLine"]>[]>([]);
  const [tf, setTf] = useState<(typeof TFS)[number]>("15m");
  const [meta, setMeta] = useState<{ source: string; age: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const c = createChart(box.current!, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: "#0e1124" }, textColor: "#8a90ad", fontFamily: "JetBrains Mono" },
      grid: { vertLines: { color: "#171b36" }, horzLines: { color: "#171b36" } },
      rightPriceScale: { borderColor: "#262b4d" },
      timeScale: { borderColor: "#262b4d", timeVisible: true },
      crosshair: { mode: 0 },
    });
    const cs = c.addSeries(CandlestickSeries, { upColor: "#3ddc97", downColor: "#ff5f6d", borderVisible: false,
      wickUpColor: "#3ddc97", wickDownColor: "#ff5f6d" });
    const vs = c.addSeries(HistogramSeries, { priceScaleId: "vol", priceFormat: { type: "volume" }, lastValueVisible: false });
    c.priceScale("vol").applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    const es = [["#ffc861", 21], ["#6cb6ff", 50], ["#ff5fa2", 200]].map(([color]) =>
      c.addSeries(LineSeries, { color: color as string, lineWidth: 1, priceLineVisible: false, lastValueVisible: false }));
    chart.current = c;
    series.current = { c: cs, v: vs, e: es };
    return () => c.remove();
  }, []);

  useEffect(() => {
    let alive = true;
    let first = true;
    const load = async () => {
      try {
        const r = await api<{ source: string; age_s: number; candles: Candle[] }>(`/market/candles/${tf}?limit=300`);
        if (!alive || !series.current) return;
        const d = r.candles;
        const t = (x: Candle) => Math.floor(x.ts / 1000) as UTCTimestamp;
        series.current.c.setData(d.map((x) => ({ time: t(x), open: x.open, high: x.high, low: x.low, close: x.close })));
        series.current.v.setData(d.map((x) => ({ time: t(x), value: x.volume, color: x.close >= x.open ? "#3ddc9755" : "#ff5f6d55" })));
        const closes = d.map((x) => x.close);
        [21, 50, 200].forEach((n, i) => {
          const e = ema(closes, n);
          series.current!.e[i].setData(d.flatMap((x, j) => (e[j] == null ? [] : [{ time: t(x), value: e[j]! }])));
        });
        if (first) { chart.current?.timeScale().fitContent(); first = false; }
        setMeta({ source: r.source, age: r.age_s });
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    };
    load();
    const iv = setInterval(load, tf === "1m" || tf === "5m" ? 5000 : 15000);
    return () => { alive = false; clearInterval(iv); };
  }, [tf]);

  useEffect(() => {
    const s = series.current?.c;
    if (!s) return;
    lines.current.forEach((l) => s.removePriceLine(l));
    lines.current = levels.map((l) => s.createPriceLine({ price: l.price, color: l.color, lineWidth: 1, lineStyle: 2, title: l.title }));
  }, [levels]);

  return (
    <div className="panel p-3">
      <div className="mb-2 flex flex-wrap items-center gap-1">
        {TFS.map((x) => (
          <button key={x} onClick={() => setTf(x)} className={`btn !min-h-9 !px-3 ${tf === x ? "!border-neon text-neon" : ""}`}>{x}</button>
        ))}
        <span className="ml-auto text-xs text-mut">
          <span className="text-amber">EMA21</span> · <span className="text-sky">EMA50</span> · <span className="text-pink">EMA200</span>
          {meta && ` · ${meta.source} BTC-USDT perp`}
        </span>
      </div>
      {error && <p className="mb-2 text-sm text-down">{error}</p>}
      <div ref={box} className="h-[420px] w-full" />
    </div>
  );
}
