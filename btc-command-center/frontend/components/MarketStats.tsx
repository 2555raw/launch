"use client";
import { pct, px, sign, usd } from "@/lib/api";
import type { Snapshot } from "@/lib/types";

const es = (b: string | null | undefined) => ({ bull: "alcista", bear: "bajista", neutral: "neutral", range: "lateral" }[b ?? ""] ?? "—");

export function biasOf(s: Snapshot | null) {
  const w = s?.timeframes["1w"]?.bias, d = s?.timeframes["1d"]?.bias;
  if (!w || !d) return null;
  return w === d && w !== "neutral" ? w : "neutral";
}

export function MarketStats({ s, error }: { s: Snapshot | null; error: string | null }) {
  if (error && !s) return <div className="panel p-4 text-sm text-down">Sin datos de mercado: {error}</div>;
  if (!s) return <div className="panel p-4 text-sm text-mut">Cargando datos de mercado…</div>;
  const atr = s.timeframes["1h"]?.atr_pct;
  const state = atr == null ? "—" : atr > 1 ? "volátil" : atr < 0.4 ? "tranquilo" : "normal";
  const bias = biasOf(s);
  const items: [string, string, string?, string?][] = [
    ["BTC-USDT", px(s.price?.last), "", s.price_check.ok ? `validado con Coinbase (${s.price_check.deviation_pct} %)` : s.price_check.reason],
    ["24 h", pct(s.price?.change_24h_pct), s.price ? sign(s.price.change_24h_pct) : "", `máx ${px(s.price?.high_24h)} · mín ${px(s.price?.low_24h)}`],
    ["Funding (8 h)", s.funding ? `${(s.funding.rate * 100).toFixed(4)} %` : "no disponible", s.funding ? sign(-s.funding.rate) : "",
      s.funding ? `próximo ${new Date(s.funding.next_funding_time).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}` : ""],
    ["Open Interest", s.open_interest ? `$${usd(s.open_interest.oi_usd / 1e6, 0)} M` : "no disponible", "",
      s.open_interest?.change_24h_pct != null ? `OKX total 24 h ${pct(s.open_interest.change_24h_pct)}` : "solo OKX"],
    ["Fear & Greed", s.fear_greed ? `${s.fear_greed.value}` : "no disponible", s.fear_greed ? (s.fear_greed.value < 25 ? "text-down" : s.fear_greed.value > 75 ? "text-up" : "") : "", s.fear_greed?.label],
    ["Long/Short cuentas", s.long_short ? s.long_short.ratio.toFixed(2) : "no disponible", "", "OKX, 1 h"],
    ["Estado del mercado", state, "", atr != null ? `ATR 1h ${atr.toFixed(2)} %` : ""],
    ["Sesgo (semanal + diario)", es(bias), bias === "bull" ? "text-up" : bias === "bear" ? "text-down" : "text-amber",
      `S ${es(s.timeframes["1w"]?.bias)} · D ${es(s.timeframes["1d"]?.bias)}`],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {items.map(([k, v, c, sub]) => (
        <div key={k} className="panel p-3">
          <div className="label">{k}</div>
          <div className={`num text-lg font-semibold capitalize ${c ?? ""}`}>{v}</div>
          {sub && <div className="text-xs text-mut">{sub}</div>}
        </div>
      ))}
    </div>
  );
}
