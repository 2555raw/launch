"use client";
// Mercado cripto de la portada en tiempo real (OKX spot, pares USDT ≈ USD). Nada inventado:
// si no llegan precios se dice, y una mini-gráfica sin datos se queda vacía.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLive } from "@/lib/live";
import type { Coin } from "@/lib/types";
import { Reveal } from "@/components/ui/Reveal";

const COLORS: Record<string, string> = {
  BTC: "#f7931a", ETH: "#627eea", SOL: "#9945ff", HYPE: "#0f9d8a", XRP: "#23292f", BNB: "#f0b90b", DOGE: "#c2a633",
  SUI: "#4da2ff", ADA: "#0033ad", LINK: "#2a5ada", AVAX: "#e84142", TRX: "#ff060a", LTC: "#345d9d", DOT: "#e6007a", NEAR: "#111111",
};
const TABS = [["all", "Todas"], ["volume", "Top volumen"], ["up", "Subiendo"], ["down", "Bajando"]] as const;
type Tab = (typeof TABS)[number][0];
type SortKey = "name" | "last" | "change" | "volume" | "range";
type Series = Record<string, [number, number][] | null>;
const STALE_MS = 45_000;

export const usd = (v?: number) => {
  if (v == null) return "—";
  const d = v >= 1000 ? 2 : v >= 1 ? 2 : v >= 0.01 ? 4 : 6;
  return "$" + v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
};
export const compact = (v?: number) => {
  if (v == null) return "—";
  const a = Math.abs(v);
  return "$" + (a >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : a >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : a >= 1e3 ? `${(v / 1e3).toFixed(2)}K` : v.toFixed(2));
};
const chg = (v?: number) => (v == null ? "—" : `${Math.abs(v).toFixed(2)}%`);

export function useSparklines() {
  const [series, setSeries] = useState<Series>({});
  useEffect(() => {
    let dead = false;
    const load = () => fetch("/api/markets/sparklines").then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!dead && d?.series) setSeries(d.series); }).catch(() => {});
    load();
    const t = setInterval(load, 300_000);
    return () => { dead = true; clearInterval(t); };
  }, []);
  return series;
}

export function Spark({ pts, w = 120, h = 32, dot = true, stroke = 1.4, last, fluid }: {
  pts: [number, number][] | null | undefined; w?: number; h?: number; dot?: boolean; stroke?: number; last?: number; fluid?: boolean;
}) {
  if (!pts || pts.length < 2) return <div style={{ width: w, height: h }} className="grid place-items-center text-[10px] text-neutral-300">sin datos</div>;
  const ys = pts.map((p) => p[1]).concat(last != null ? [last] : []);
  const lo = Math.min(...ys), hi = Math.max(...ys), span = hi - lo || 1;
  const xy = ys.map((y, i) => [(i / (ys.length - 1)) * (w - 4) + 2, h - 3 - ((y - lo) / span) * (h - 6)]);
  const up = ys[ys.length - 1] >= ys[0];
  const c = up ? "#03a10e" : "#e30000";
  const [ex, ey] = xy[xy.length - 1];
  return (
    <div className="relative" style={{ width: fluid ? "100%" : w, height: h }}>
      <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="block" aria-hidden>
        <polyline points={xy.map((p) => p.join(",")).join(" ")} fill="none" stroke={c} strokeWidth={stroke}
          vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      {dot && <span className="absolute h-[5px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ left: `${(ex / w) * 100}%`, top: ey, background: c }} />}
    </div>
  );
}

export function CoinIcon({ s, size = 20 }: { s: string; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: COLORS[s] ?? "#777", fontSize: size * 0.45 }} aria-hidden>
      {s[0]}
    </span>
  );
}

export function Change({ v, className = "" }: { v?: number; className?: string }) {
  if (v == null) return <span className="text-neutral-400">—</span>;
  const up = v >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 tabular-nums ${up ? "text-[#03a10e]" : "text-[#e30000]"} ${className}`}>
      <svg viewBox="0 0 10 10" className={`h-2 w-2 ${up ? "" : "rotate-180"}`} aria-hidden><path d="M5 1.5L9 8H1z" fill="currentColor" /></svg>
      {chg(v)}
    </span>
  );
}

/** Abre el buscador ⌘K desde cualquier parte de la portada (p. ej. la lupa de la barra de navegación). */
export const openPalette = () => window.dispatchEvent(new Event("hq-open-palette"));

export function MarketSection() {
  const { markets, marketsAt, connected } = useLive();
  const series = useSparklines();
  const [tab, setTab] = useState<Tab>("all");
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: "volume", dir: -1 });
  const [palette, setPalette] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((p) => !p); }
      else if (e.key === "/" && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); setPalette(true); }
    };
    const open = () => setPalette(true);
    window.addEventListener("keydown", k);
    window.addEventListener("hq-open-palette", open);
    return () => { window.removeEventListener("keydown", k); window.removeEventListener("hq-open-palette", open); };
  }, []);

  const coins = useMemo(() => markets.filter((c) => c.available && c.last != null), [markets]);
  const stale = !!marketsAt && now - marketsAt > STALE_MS;
  const byVol = useMemo(() => [...coins].sort((a, b) => (b.volume_24h_usd ?? 0) - (a.volume_24h_usd ?? 0)), [coins]);
  const gainer = useMemo(() => [...coins].sort((a, b) => (b.change_24h_pct ?? -1e9) - (a.change_24h_pct ?? -1e9))[0], [coins]);
  const loser = useMemo(() => [...coins].sort((a, b) => (a.change_24h_pct ?? 1e9) - (b.change_24h_pct ?? 1e9))[0], [coins]);

  const rows = useMemo(() => {
    let r = coins;
    if (tab === "up") r = r.filter((c) => (c.change_24h_pct ?? 0) > 0);
    if (tab === "down") r = r.filter((c) => (c.change_24h_pct ?? 0) < 0);
    if (tab === "volume") r = byVol.slice(0, 5);
    const val = (c: Coin): number | string => sort.k === "name" ? c.name : sort.k === "last" ? c.last ?? 0
      : sort.k === "change" ? c.change_24h_pct ?? 0 : sort.k === "volume" ? c.volume_24h_usd ?? 0
      : c.high_24h && c.low_24h ? (c.high_24h - c.low_24h) / c.low_24h : 0;
    return [...r].sort((a, b) => {
      const x = val(a), y = val(b);
      return (typeof x === "string" ? x.localeCompare(y as string) : x - (y as number)) * sort.dir;
    });
  }, [coins, byVol, tab, sort]);

  const goTo = useCallback((sym: string) => {
    setPalette(false);
    setTab("all");
    setFlash(sym);
    requestAnimationFrame(() => document.getElementById(`row-${sym}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
    setTimeout(() => setFlash(null), 1800);
  }, []);

  const th = (k: SortKey, label: string, cls = "") => (
    <th className={`px-3 py-3.5 font-normal ${cls}`}>
      <button onClick={() => setSort((s) => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : k === "name" ? 1 : -1 }))}
        className={`inline-flex items-center gap-1 transition-colors hover:text-[#1d1d1f] ${sort.k === k ? "text-[#1d1d1f]" : ""}`}>
        {label}
        <svg viewBox="0 0 10 12" className="h-2.5 w-2" aria-hidden>
          <path d="M5 1L8 4.5H2z" fill={sort.k === k && sort.dir === 1 ? "currentColor" : "#c4c4c4"} />
          <path d="M5 11L8 7.5H2z" fill={sort.k === k && sort.dir === -1 ? "currentColor" : "#c4c4c4"} />
        </svg>
      </button>
    </th>
  );

  return (
    <div>
      <button onClick={() => setPalette(true)}
        className="search-pill mx-auto flex h-12 w-full max-w-[440px] items-center gap-2.5 rounded-full px-5 text-left text-[15px] text-[#86868b]">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        Buscar una cripto
        <span className="ml-auto hidden gap-1 sm:flex"><kbd className="kbd">⌘</kbd><kbd className="kbd">K</kbd></span>
      </button>

      {/* destacados */}
      <div className="mt-14 grid gap-4 sm:grid-cols-3">
        <Reveal delay={0}><Highlight label="Mayor volumen (24h)" coin={byVol[0]} pts={byVol[0] && series[byVol[0].symbol]}
          value={<span className="tabular-nums">{compact(byVol[0]?.volume_24h_usd)}</span>} /></Reveal>
        <Reveal delay={90}><Highlight label="Mayor subida (24h)" coin={gainer} pts={gainer && series[gainer.symbol]} value={<Change v={gainer?.change_24h_pct} />} /></Reveal>
        <Reveal delay={180}><Highlight label="Mayor caída (24h)" coin={loser} pts={loser && series[loser.symbol]} value={<Change v={loser?.change_24h_pct} />} /></Reveal>
      </div>

      {/* pestañas, como un control segmentado */}
      <Reveal className="mt-14 flex flex-wrap items-center gap-3">
        <div className="segmented" role="tablist" aria-label="Filtrar criptos">
          {TABS.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={tab === id ? "on" : ""}>{label}</button>
          ))}
        </div>
        <span className={`ml-auto flex items-center gap-1.5 text-[12px] ${!coins.length || stale ? "text-[#e30000]" : "text-[#86868b]"}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${!coins.length || stale ? "bg-[#e30000]" : "live-dot bg-[#03a10e]"}`} />
          {!coins.length ? (connected ? "Esperando precios…" : "Datos no disponibles") : stale ? "Desactualizado" : "En vivo · OKX spot · USDT≈USD"}
        </span>
      </Reveal>

      {/* tabla */}
      <Reveal className="apple-card mt-4 overflow-hidden">
        {!coins.length ? (
          <div className="px-6 py-20 text-center text-[15px] text-[#86868b]">
            {connected ? "Cargando precios reales…" : "Los datos de mercado no están disponibles ahora mismo. No se muestra nada inventado."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-[13px]">
              <thead>
                <tr className="border-b border-black/[.06] text-left text-[12px] text-[#86868b]">
                  {th("name", "Cripto", "pl-6")}
                  {th("last", "Precio", "text-right")}
                  {th("change", "24h", "text-right")}
                  <th className="px-3 py-3.5 text-center font-normal">Últimas 24h</th>
                  {th("volume", "Volumen 24h", "text-right")}
                  {th("range", "Rango 24h", "pr-6 text-right")}
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.symbol} id={`row-${c.symbol}`}
                    className={`border-b border-black/[.05] transition-colors duration-300 last:border-0 hover:bg-black/[.02] ${flash === c.symbol ? "bg-[#0071e3]/[.07]" : ""}`}>
                    <td className="py-3.5 pr-3 pl-6">
                      <div className="flex items-center gap-3">
                        <CoinIcon s={c.symbol} size={24} />
                        <span className="font-medium text-[#1d1d1f]">{c.name}</span>
                        <span className="text-[12px] text-[#86868b]">{c.symbol}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right font-medium tabular-nums">{usd(c.last)}</td>
                    <td className="px-3 py-3.5 text-right"><Change v={c.change_24h_pct} /></td>
                    <td className="px-3 py-2"><div className="flex justify-center"><Spark pts={series[c.symbol]} last={c.last} w={84} h={26} /></div></td>
                    <td className="px-3 py-3.5 text-right tabular-nums">{compact(c.volume_24h_usd)}</td>
                    <td className="py-3.5 pr-6 pl-3 text-right text-[12px] text-[#86868b] tabular-nums">
                      {usd(c.low_24h)} – {usd(c.high_24h)}
                    </td>
                  </tr>
                ))}
                {!rows.length && <tr><td colSpan={6} className="px-6 py-12 text-center text-[#86868b]">Ninguna cripto en esta pestaña ahora mismo.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </Reveal>

      {palette && <Palette coins={byVol} onPick={goTo} onClose={() => setPalette(false)} />}
    </div>
  );
}

function Highlight({ label, coin, pts, value }: { label: string; coin?: Coin; pts?: [number, number][] | null; value: React.ReactNode }) {
  return (
    <div className="apple-card lift p-6">
      <div className="text-[12px] font-medium text-[#86868b]">{label}</div>
      <div className="mt-4 h-[72px]">{coin ? <Spark pts={pts} last={coin.last} w={240} h={72} stroke={1.8} fluid /> : null}</div>
      <div className="mt-5 flex items-center gap-2.5 text-[15px]">
        {coin ? <>
          <CoinIcon s={coin.symbol} size={22} />
          <span className="truncate font-semibold text-[#1d1d1f]">{coin.name}</span>
          <span className="ml-auto font-semibold">{value}</span>
        </> : <span className="text-[#86868b]">Sin datos</span>}
      </div>
    </div>
  );
}

/** Buscador tipo ⌘K: fondo desenfocado, lista por volumen, flechas + Enter, Esc para cerrar. */
function Palette({ coins, onPick, onClose }: { coins: Coin[]; onPick: (s: string) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? coins.filter((c) => c.name.toLowerCase().includes(t) || c.symbol.toLowerCase().includes(t)) : coins;
  }, [q, coins]);
  useEffect(() => setI(0), [q]);
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(x + 1, list.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
    else if (e.key === "Enter" && list[i]) onPick(list[i].symbol);
  };
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-white/40 px-4 pt-[12vh] backdrop-blur-md" onMouseDown={onClose}
      role="dialog" aria-modal="true" aria-label="Buscar cripto">
      <div className="hq-pop w-full max-w-[580px] overflow-hidden rounded-[26px] border border-neutral-200 bg-white shadow-[0_24px_80px_-20px_rgba(0,0,0,.25)]"
        onMouseDown={(e) => e.stopPropagation()} onKeyDown={key}>
        <div className="flex items-center gap-3 border-b border-neutral-100 px-5 py-4">
          <svg viewBox="0 0 24 24" className="h-5 w-5 text-neutral-400" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar una cripto"
            className="min-w-0 flex-1 bg-transparent text-[17px] text-neutral-900 outline-none placeholder:text-neutral-400" aria-label="Buscar una cripto" />
          <button onClick={onClose} className="kbd !h-6 !px-2 hover:bg-neutral-200">Esc</button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-2">
          <div className="flex items-center gap-1.5 px-3 pt-1 pb-2 text-[11px] text-neutral-500">
            <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>
            {q ? `${list.length} resultado${list.length === 1 ? "" : "s"}` : "Top por volumen"}
          </div>
          {list.map((c, k) => (
            <button key={c.symbol} onClick={() => onPick(c.symbol)} onMouseEnter={() => setI(k)}
              className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left ${k === i ? "bg-neutral-100" : ""}`}>
              <CoinIcon s={c.symbol} size={34} />
              <div className="min-w-0 flex-1 leading-tight">
                <div className="text-[14px] text-neutral-900">{c.name} <span className="text-neutral-400">{c.symbol}</span></div>
                <div className="mt-0.5 text-[12px] text-neutral-400 tabular-nums">{usd(c.last)} <span className="ml-2">Vol: {compact(c.volume_24h_usd)}</span></div>
              </div>
              <span className={`text-[13px] tabular-nums ${(c.change_24h_pct ?? 0) >= 0 ? "text-[#03a10e]" : "text-[#e30000]"}`}>
                {c.change_24h_pct == null ? "—" : `${c.change_24h_pct >= 0 ? "+" : ""}${c.change_24h_pct.toFixed(2)}%`}
              </span>
            </button>
          ))}
          {!list.length && <div className="px-3 py-8 text-center text-sm text-neutral-500">No hay ninguna cripto con «{q}».</div>}
        </div>
      </div>
    </div>
  );
}
