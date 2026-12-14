"use client";
import { useMemo, useState } from "react";
import { Office, type OfficeData } from "@/components/office/Office";
import { AgentPanel } from "@/components/AgentPanel";
import { AGENTS, STATE_COLOR, type AgentId, type AgentState } from "@/lib/agents";
import { useLive, usePoll } from "@/lib/live";
import { useBarkSignal, usePriceHistory } from "@/lib/hooks";
import { pct, px, sign, usd } from "@/lib/api";
import type { Snapshot } from "@/lib/types";

type History = { stats: { trades: number; win_rate: number | null; net_pnl: number };
  closed_positions: { net_pnl: number }[] };
type Services = Record<string, { status: string; reason?: string | null }>;

export default function OfficePage() {
  const live = useLive();
  const hist = usePriceHistory();
  const snap = usePoll<Snapshot>("/market/snapshot", 60_000);
  const history = usePoll<History>("/paper/history?limit=20", 30_000);
  const services = usePoll<Services>("/services", 60_000);
  const bark = useBarkSignal(60_000);
  const [sel, setSel] = useState<AgentId | null>("bark");
  const ok = live.connected && !live.stale;
  const acc = live.account;

  const svc = useMemo(() => {
    const v = Object.values(services.data ?? {});
    const failed = v.filter((s) => s.status === "no disponible" && !s.reason?.startsWith("no configurado"));
    return { ok: v.filter((s) => s.status === "ok" || s.status === "configurado").length, total: v.length, failed: failed.length };
  }, [services.data]);

  const dayLossUsed = acc ? Math.max(0, -acc.pnl_day) / (acc.equity * Number(acc.risk.daily_loss_limit_pct) / 100) * 100 : null;

  const status: Record<AgentId, [AgentState, string]> = {
    bark: !ok ? ["descansando", "sin datos en vivo"] : bark.loading ? ["analizando", "revisando las 8 temporalidades"]
      : bark.signal && bark.signal.action !== "ESPERAR" ? ["alerta", `señal ${bark.signal.action} activa`]
      : ["trabajando", bark.signal ? "vigilando: de momento, esperar" : "preparando el primer análisis"],
    max: services.error ? ["descansando", "sin respuesta del backend"] : svc.failed ? ["alerta", `${svc.failed} servicio(s) caído(s)`]
      : ["trabajando", `${svc.ok} de ${svc.total} servicios conectados`],
    nova: snap.data?.fear_greed ? ["trabajando", `Fear & Greed ${snap.data.fear_greed.value}`] : ["descansando", "sin datos de sentimiento"],
    quant: !acc ? ["descansando", "sin datos de la cuenta"] : acc.halted ? ["alerta", "cuenta detenida"]
      : (dayLossUsed ?? 0) > 70 ? ["alerta", "cerca del límite de pérdida diaria"] : ["trabajando", `exposición ${usd(acc.exposure, 0)} USDT`],
    atlas: history.data ? ["trabajando", `${history.data.stats.trades} operaciones analizadas`] : ["descansando", "sin historial"],
  };

  const data: OfficeData = {
    last: live.price?.last ?? null, history: hist,
    fng: snap.data?.fear_greed ?? null, equity: acc?.equity ?? null, dayLossUsedPct: dayLossUsed,
    winRate: history.data?.stats.win_rate ?? null, trades: history.data?.stats.trades ?? 0,
    results: (history.data?.closed_positions ?? []).map((p) => p.net_pnl).reverse(),
    servicesOk: svc.ok, servicesTotal: svc.total, signal: bark.signal?.action ?? null,
    states: Object.fromEntries(Object.entries(status).map(([k, v]) => [k, v[0]])) as Record<AgentId, AgentState>,
    selected: sel,
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="rounded-2xl border border-line bg-[#070915] p-2 shadow-[0_0_40px_#5ef2c61a]">
          <Office data={data} onSelect={setSel} />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {AGENTS.map((a) => (
            <button key={a.id} onClick={() => setSel(a.id)}
              className={`panel p-3 text-left ${sel === a.id ? "border-neon" : ""}`}>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ background: STATE_COLOR[status[a.id][0]] }} />
                <b className="font-pixel text-lg">{a.name}</b>
              </div>
              <div className="text-xs text-mut">{a.role}</div>
              <div className="mt-1 text-xs">{status[a.id][1]}</div>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["BTC 24h", snap.data?.price ? pct(snap.data.price.change_24h_pct) : "—", snap.data?.price ? sign(snap.data.price.change_24h_pct) : ""],
            ["Equity (paper)", acc ? `$${usd(acc.equity)}` : "—", ""],
            ["PnL hoy", acc ? `${acc.pnl_day >= 0 ? "+" : ""}$${usd(acc.pnl_day)}` : "—", acc ? sign(acc.pnl_day) : ""],
            ["Posiciones abiertas", acc ? String(acc.positions.length) : "—", ""],
          ].map(([k, v, c]) => (
            <div key={k} className="panel p-3"><div className="label">{k}</div><div className={`num text-lg font-semibold ${c}`}>{v}</div></div>
          ))}
        </div>
        {!ok && <p className="text-sm text-down">Sin datos en vivo: {live.reason ?? "arranca el backend (puerto 8000)."} BTC {px(live.price?.last)}</p>}
      </div>
      <div className="min-w-0">
        {sel ? (
          <AgentPanel id={sel} state={status[sel][0]} reason={status[sel][1]} signal={bark.signal} loading={bark.loading}
            error={bark.error} onAsk={bark.ask} onClose={() => setSel(null)} />
        ) : (
          <div className="panel p-4 text-sm text-mut">Haz clic en un agente de la oficina para ver qué hace y hablar con él.</div>
        )}
      </div>
    </div>
  );
}
