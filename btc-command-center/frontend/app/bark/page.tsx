"use client";
import { useState } from "react";
import { SignalCard } from "@/components/SignalCard";
import { useBarkSignal } from "@/lib/hooks";
import { usePoll } from "@/lib/live";
import { px } from "@/lib/api";
import type { Snapshot } from "@/lib/types";

const es = (b: string | null | undefined) => ({ bull: "alcista", bear: "bajista", neutral: "neutral", range: "lateral" }[b ?? ""] ?? "sin datos");
const ORDER = ["1M", "1w", "1d", "4h", "1h", "15m", "5m", "1m"];
const NAMES: Record<string, string> = { "1M": "Mensual", "1w": "Semanal", "1d": "Diario", "4h": "4H", "1h": "1H", "15m": "15M", "5m": "5M", "1m": "1M (minuto)" };

type Q = "signal" | "levels" | "story";

export default function Bark() {
  const bark = useBarkSignal(0);
  const snap = usePoll<Snapshot>("/market/snapshot", 60_000);
  const [q, setQ] = useState<Q | null>(null);
  const ask = (x: Q) => { setQ(x); if (x !== "story") bark.ask(); };
  const s = snap.data;
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <div className="panel flex flex-wrap items-center gap-4 p-4">
        <div className="font-pixel text-4xl text-neon">BARK 🐕</div>
        <div className="text-sm text-mut">Analista de BTC. Usa solo datos reales y el motor de reglas v1. Si no hay una oportunidad clara, te dice que esperes.</div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-neon" onClick={() => ask("signal")} disabled={bark.loading}>¿Ahora se shortea o se longea?</button>
        <button className="btn" onClick={() => ask("levels")} disabled={bark.loading}>¿Qué niveles debo vigilar?</button>
        <button className="btn" onClick={() => ask("story")}>¿Qué está pasando con BTC?</button>
      </div>
      {bark.loading && <p className="text-sm text-mut">BARK está consultando las 8 temporalidades…</p>}
      {bark.error && <p className="text-sm text-down">{bark.error}</p>}
      {q === "signal" && bark.signal && !bark.loading && <SignalCard s={bark.signal} />}
      {q === "levels" && bark.signal && !bark.loading && (
        <div className="panel p-4">
          <h2 className="font-pixel text-xl">Niveles cerca del precio ({px(bark.signal.price)})</h2>
          <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
            {bark.signal.levels_to_watch.map((l, i) => (
              <li key={i} className="num">{px(l.price)}{l.price_high ? `–${px(l.price_high)}` : ""} <span className="text-mut">{l.kind} ({l.tf}{l.touches ? `, ${l.touches} toques` : ""})</span></li>
            ))}
          </ul>
        </div>
      )}
      {q === "story" && (s ? (
        <div className="panel p-4 text-sm">
          <h2 className="font-pixel text-xl">Así está BTC ahora ({px(s.price?.last)})</h2>
          <ul className="mt-2 space-y-1">
            {ORDER.map((k) => {
              const t = s.timeframes[k];
              return <li key={k}><b>{NAMES[k]}:</b> {t?.ok ? <>sesgo {es(t.bias)}, estructura {es(t.trend)}, RSI {t.rsi?.toFixed(0) ?? "—"}{t.structure?.events.length ? `, último evento ${t.structure.events.at(-1)!.kind} ${es(t.structure.events.at(-1)!.direction)} en ${px(t.structure.events.at(-1)!.level)}` : ""}</> : <span className="text-down">sin datos ({t?.reason})</span>}</li>;
            })}
          </ul>
          <p className="mt-3">Funding {s.funding ? `${(s.funding.rate * 100).toFixed(4)} %` : "no disponible"} · Fear & Greed {s.fear_greed ? `${s.fear_greed.value} (${s.fear_greed.label})` : "no disponible"} · liquidaciones última hora en OKX: {s.liquidations ? `${s.liquidations.long_btc} BTC de largos, ${s.liquidations.short_btc} BTC de cortos` : "no disponible"}.</p>
          <p className="mt-2 text-mut">Resumen generado con reglas a partir de los datos. Cuando se conecte el LLM (fase 3), BARK lo explicará con sus palabras, sin poder cambiar los números.</p>
        </div>
      ) : <p className="text-sm text-mut">{snap.error ?? "Cargando…"}</p>)}
      <div className="panel p-4 text-sm">
        <label className="label" htmlFor="bark-chat">Chat libre con BARK</label>
        <input id="bark-chat" className="field mt-1" disabled placeholder="«¿Cerramos?», «¿Sigue siendo válida nuestra operación?»…" />
        <p className="mt-2 text-mut">Este cuadro sigue sin conectar: el chat con BARK está en el Trading Floor (al seleccionarlo) y en AI Chat, y la supervisión de operaciones llegará en la fase 7. Las tres preguntas de arriba ya funcionan con datos reales.</p>
      </div>
    </div>
  );
}
