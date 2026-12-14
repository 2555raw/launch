"use client";
import { useState } from "react";
import { usePoll } from "@/lib/live";
import { px } from "@/lib/api";
import type { Snapshot } from "@/lib/types";

const ORDER = ["1M", "1w", "1d", "4h", "1h", "15m", "5m", "1m"];
const es = (b: string | null | undefined) => ({ bull: "alcista", bear: "bajista", neutral: "neutral", range: "lateral", mixed: "mixto" }[b ?? ""] ?? "—");
const col = (b: string | null | undefined) => (b === "bull" ? "text-up" : b === "bear" ? "text-down" : "text-mut");
const f = (v: number | null | undefined, d = 1) => (v == null ? "—" : v.toFixed(d));

export default function Analysis() {
  const { data: s, error } = usePoll<Snapshot>("/market/snapshot", 30_000);
  const [tf, setTf] = useState("1h");
  if (!s) return <p className="text-sm text-mut">{error ?? "Cargando análisis…"}</p>;
  const t = s.timeframes[tf];
  const ob = s.order_book;
  return (
    <div className="flex flex-col gap-4">
      <div className="panel overflow-x-auto p-4">
        <h2 className="mb-2 font-pixel text-xl">Análisis multitemporal</h2>
        <table className="w-full min-w-[900px] text-sm">
          <thead className="text-left text-xs text-mut"><tr>
            {["TF", "Sesgo", "Estructura", "EMAs 9/21/50", "vs EMA200", "RSI", "MACD hist", "ATR %", "VWAP", "Bollinger", "Vol z", "Datos"].map((h) => <th key={h} className="pr-3 pb-2 font-normal">{h}</th>)}
          </tr></thead>
          <tbody>{ORDER.map((k) => {
            const x = s.timeframes[k];
            if (!x?.ok) return <tr key={k}><td className="py-1.5 pr-3 font-semibold">{k}</td><td colSpan={11} className="text-down">sin datos: {x?.reason}</td></tr>;
            return (
              <tr key={k} onClick={() => setTf(k)} className={`num cursor-pointer border-t border-line/60 ${tf === k ? "bg-panel2" : ""}`}>
                <td className="py-1.5 pr-3 font-semibold">{k}</td>
                <td className={`pr-3 ${col(x.bias)}`}>{es(x.bias)}</td>
                <td className={`pr-3 ${col(x.trend)}`}>{es(x.trend)}</td>
                <td className={`pr-3 ${col(x.ema_stack)}`}>{es(x.ema_stack)}</td>
                <td className="pr-3">{x.ema200 == null ? "—" : x.close! > x.ema200 ? <span className="text-up">encima</span> : <span className="text-down">debajo</span>}</td>
                <td className="pr-3">{f(x.rsi, 0)}</td>
                <td className={`pr-3 ${(x.macd_hist ?? 0) >= 0 ? "text-up" : "text-down"}`}>{f(x.macd_hist)}</td>
                <td className="pr-3">{f(x.atr_pct, 2)}</td>
                <td className="pr-3">{px(x.vwap)}</td>
                <td className="pr-3">{px(x.bb_lower)}–{px(x.bb_upper)}</td>
                <td className="pr-3">{f(x.volume_z)}</td>
                <td className={x.fresh ? "text-up" : "text-amber"}>{x.fresh ? "frescos" : "viejos"}</td>
              </tr>
            );
          })}</tbody>
        </table>
        <p className="mt-2 text-xs text-mut">Toca una fila para ver su estructura. Fuente: OKX BTC-USDT perpetuo, solo velas cerradas.</p>
      </div>
      {t?.ok && t.structure && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="panel p-4 text-sm">
            <h3 className="font-pixel text-lg">Estructura {tf}</h3>
            <div className="label mt-2">BOS / CHoCH recientes</div>
            <ul>{t.structure.events.slice().reverse().map((e, i) => <li key={i} className="num"><span className={col(e.direction)}>{e.kind} {es(e.direction)}</span> en {px(e.level)}</li>)}</ul>
            <div className="label mt-2">Fair Value Gaps sin rellenar</div>
            <ul>{t.structure.fvgs.map((z, i) => <li key={i} className="num"><span className={col(z.direction)}>{es(z.direction)}</span> {px(z.low)}–{px(z.high)}</li>)}{!t.structure.fvgs.length && <li className="text-mut">ninguno</li>}</ul>
            <div className="label mt-2">Order blocks sin mitigar</div>
            <ul>{t.structure.order_blocks.map((z, i) => <li key={i} className="num"><span className={col(z.direction)}>{es(z.direction)}</span> {px(z.low)}–{px(z.high)}</li>)}{!t.structure.order_blocks.length && <li className="text-mut">ninguno</li>}</ul>
            <div className="label mt-2">Barridos de liquidez (últimas 20 velas)</div>
            <ul>{t.structure.sweeps.map((z, i) => <li key={i} className="num"><span className={col(z.direction)}>{z.direction === "bull" ? "barrió mínimos" : "barrió máximos"}</span> en {px(z.level)}</li>)}{!t.structure.sweeps.length && <li className="text-mut">ninguno</li>}</ul>
          </div>
          <div className="panel p-4 text-sm">
            <h3 className="font-pixel text-lg">Soportes y resistencias {tf}</h3>
            <ul className="mt-2 grid grid-cols-2 gap-1">
              {t.structure.levels.slice().sort((a, b) => b.price - a.price).map((l, i) => (
                <li key={i} className="num"><span className={l.kind === "support" ? "text-up" : "text-down"}>{px(l.price)}</span> <span className="text-mut">{l.touches}×</span></li>
              ))}
            </ul>
            <h3 className="mt-4 font-pixel text-lg">Order book (OKX, ±0,5 % / ±1 %)</h3>
            {ob ? <ul className="num mt-1">
              <li>Compras: {String(ob["bid_btc_0.5"])} / {String(ob["bid_btc_1.0"])} BTC</li>
              <li>Ventas: {String(ob["ask_btc_0.5"])} / {String(ob["ask_btc_1.0"])} BTC</li>
              <li>Desequilibrio ±1 %: {String(ob["imbalance_1.0"])}</li>
            </ul> : <p className="text-mut">no disponible</p>}
            <h3 className="mt-4 font-pixel text-lg">Liquidaciones</h3>
            {s.liquidations ? <p className="num">{s.liquidations.long_btc} BTC largos · {s.liquidations.short_btc} BTC cortos <span className="text-mut">({s.liquidations.window})</span></p> : <p className="text-mut">no disponible</p>}
            <p className="text-xs text-mut">Mapa de calor de liquidaciones: no conectado (requiere una API de pago, por ejemplo CoinGlass).</p>
          </div>
        </div>
      )}
    </div>
  );
}
