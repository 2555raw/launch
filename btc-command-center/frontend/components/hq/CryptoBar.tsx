"use client";
// Barra fija inferior con precios reales (OKX spot, pares USDT ≈ USD). Sin datos inventados:
// si no llegan precios se dice claramente, y si son viejos se marcan como desactualizados.
import { useEffect, useState } from "react";
import { useLive } from "@/lib/live";
import { pct, px } from "@/lib/api";

const MAIN = ["BTC", "ETH", "SOL", "HYPE", "XRP", "BNB"];
const EXTRA = ["DOGE", "SUI", "ADA", "LINK", "AVAX", "TRX", "LTC", "DOT", "NEAR"];
const COLORS: Record<string, string> = {
  BTC: "#f7931a", ETH: "#8c8cf7", SOL: "#14f195", HYPE: "#97fce4", XRP: "#c9d1d9", BNB: "#f3ba2f", DOGE: "#c2a633",
  SUI: "#4da2ff", ADA: "#3468d1", LINK: "#2a5ada", AVAX: "#e84142", TRX: "#ff3b30", LTC: "#a6a9aa", DOT: "#e6007a", NEAR: "#9ee6c2",
};
const STALE_MS = 45_000;

export function CryptoBar() {
  const { markets, marketsAt, connected } = useLive();
  const [extras, setExtras] = useState(true);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, []);
  useEffect(() => { const v = localStorage.getItem("hq.extras"); if (v) setExtras(v === "1"); }, []);
  const by = Object.fromEntries(markets.map((c) => [c.symbol, c]));
  const syms = extras ? [...MAIN, ...EXTRA] : MAIN;
  const stale = !!marketsAt && now - marketsAt > STALE_MS;
  const none = !markets.length;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[.06] bg-[#08090f]/70 backdrop-blur-xl backdrop-saturate-150 lg:left-60">
      <div className="flex h-10 items-center">
        <div className="flex min-w-0 flex-1 items-center gap-0 overflow-x-auto [scrollbar-width:none]">
          {none ? (
            <span className="flex items-center gap-2 px-4 text-xs text-down">
              <span className="h-1.5 w-1.5 rounded-full bg-down" />
              Datos de mercado no disponibles{connected ? "" : ": backend desconectado"}
            </span>
          ) : syms.map((s) => {
            const c = by[s];
            const ok = c?.available && c.last != null;
            const ch = c?.change_24h_pct ?? 0;
            const up = ch >= 0;
            return (
              <div key={s} className={`flex shrink-0 items-center gap-1.5 border-r border-white/[.05] px-3 text-xs ${stale ? "opacity-50" : ""}`}
                title={ok ? `${c.name} · 24h máx ${px(c.high_24h)} · mín ${px(c.low_24h)}` : `${s}: sin datos ahora mismo`}>
                <span className="grid h-4 w-4 place-items-center rounded-full text-[8px] font-bold text-black" style={{ background: COLORS[s] ?? "#888" }}>{s[0]}</span>
                <b className="font-semibold text-ink/90">{s}</b>
                {ok ? (
                  <>
                    <span className="num text-ink">${px(c.last)}</span>
                    <span className={`num flex items-center gap-0.5 ${up ? "text-up" : "text-down"}`}>
                      <span className="text-[8px]">{up ? "▲" : "▼"}</span>{pct(c.change_24h_pct)}
                    </span>
                  </>
                ) : <span className="text-mut">no disponible</span>}
              </div>
            );
          })}
        </div>
        <div className="flex shrink-0 items-center gap-2 border-l border-white/[.06] px-3 text-[10px] text-mut">
          {stale ? <span className="text-amber">● desactualizado</span> : !none && <span className="text-up">● en vivo</span>}
          <span className="hidden sm:inline">OKX spot · USDT≈USD</span>
          <button className="rounded border border-white/10 px-1.5 py-0.5 hover:border-neon hover:text-ink"
            onClick={() => { setExtras(!extras); localStorage.setItem("hq.extras", extras ? "0" : "1"); }}
            aria-pressed={extras} title="Mostrar u ocultar más criptos">{extras ? "− extras" : "+ extras"}</button>
        </div>
      </div>
    </div>
  );
}
