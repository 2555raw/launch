"use client";

import { useEffect, useMemo, useState } from "react";
import { ago, short } from "@/lib/format";

type K = { t: number; o: number; h: number; l: number; c: number };
type T = { txid: string; owner: string; blockTime: number; side: "buy" | "sell"; amountA: number; amountB: number };

function fmtPrice(p: number): string {
  if (!p) return "0";
  if (p >= 0.01) return p.toFixed(4);
  const e = Math.floor(Math.log10(p));
  return `${(p / 10 ** e).toFixed(2)}e${e}`;
}

// Candles in ZEC from Raydium's 15-minute history, drawn here: no chart iframe, no third party.
export default function PriceChart({ poolId, symbol }: { poolId: string; symbol: string }) {
  const [k, setK] = useState<K[] | null>(null);
  const [trades, setTrades] = useState<T[]>([]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [a, b] = await Promise.all([
        fetch(`/api/history?kind=kline&poolId=${poolId}`).then((r) => r.json()).catch(() => ({ rows: [] })),
        fetch(`/api/history?kind=trade&poolId=${poolId}`).then((r) => r.json()).catch(() => ({ rows: [] })),
      ]);
      if (!alive) return;
      setK((a.rows as K[]).slice().sort((x, y) => x.t - y.t).slice(-96));
      setTrades(b.rows as T[]);
    };
    load();
    const id = setInterval(load, 15_000);
    return () => { alive = false; clearInterval(id); };
  }, [poolId]);

  const W = 760, H = 300, P = 8;
  const geo = useMemo(() => {
    if (!k || k.length === 0) return null;
    const hi = Math.max(...k.map((x) => x.h));
    const lo = Math.min(...k.map((x) => x.l));
    const span = hi - lo || hi || 1;
    const y = (v: number) => P + (H - 2 * P) * (1 - (v - lo) / span);
    const step = (W - 2 * P) / k.length;
    return { hi, lo, y, step };
  }, [k]);

  const last = k && k.length ? k[k.length - 1].c : 0;
  const first = k && k.length ? k[0].o : 0;
  const change = first ? ((last - first) / first) * 100 : 0;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12, gap: 12, flexWrap: "wrap" }}>
        <div>
          <span className="dim" style={{ fontSize: 13 }}>${symbol} price in ZEC · 15 min</span>
          <div style={{ fontFamily: "var(--display)", fontSize: 26, fontWeight: 700 }}>
            {fmtPrice(last)} <span className={change >= 0 ? "up" : "down"} style={{ fontSize: 16 }}>{change >= 0 ? "+" : ""}{change.toFixed(1)}%</span>
          </div>
        </div>
      </div>
      {k === null && <div className="skeleton" style={{ height: 300 }} />}
      {k && k.length === 0 && <div className="empty" style={{ padding: 40 }}>No trades yet.</div>}
      {geo && k && (
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label={`${symbol} price chart`}>
          {[0.25, 0.5, 0.75].map((f) => <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke="#dcebf8" />)}
          {k.map((c, i) => {
            const x = P + i * geo.step + geo.step / 2;
            const up = c.c >= c.o;
            const col = up ? "#16a34a" : "#e11d48";
            const top = geo.y(Math.max(c.o, c.c));
            const bot = geo.y(Math.min(c.o, c.c));
            return (
              <g key={c.t}>
                <line x1={x} x2={x} y1={geo.y(c.h)} y2={geo.y(c.l)} stroke={col} strokeWidth={1} />
                <rect x={x - Math.max(1, geo.step * 0.32)} y={top} width={Math.max(2, geo.step * 0.64)} height={Math.max(1, bot - top)} fill={col} rx={1} />
              </g>
            );
          })}
        </svg>
      )}
      {trades.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <div className="dim" style={{ fontSize: 13, marginBottom: 6 }}>Latest trades</div>
          <div className="lines">
            {trades.slice(0, 8).map((t) => (
              <div key={t.txid}>
                <span>
                  <b className={t.side === "buy" ? "up" : "down"} style={{ textTransform: "capitalize" }}>{t.side}</b>{" "}
                  <span className="mono dim">{short(t.owner)}</span>
                </span>
                <b>{Number(t.amountB).toFixed(4)} ZEC <span className="dim" style={{ fontWeight: 400 }}>· {ago(t.blockTime * 1000)}</span></b>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
