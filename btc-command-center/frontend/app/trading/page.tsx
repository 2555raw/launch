"use client";
import { useMemo, useState } from "react";
import { Office, type Line, type OfficeData } from "@/components/office/Office";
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

  // Lo que dice cada agente. Todo sale de datos reales; "urgent" = algo que tienes que hacer tú a mano.
  const sig = bark.signal;
  const llm = services.data?.["llm (agentes)"];
  const nearSl = (acc?.positions ?? []).filter((p) => {
    const stop = p.stop_loss, ref = p.initial_stop ?? p.stop_loss;
    if (stop == null || ref == null) return false;
    const dir = p.side === "long" ? 1 : -1, total = Math.abs(p.entry_price - ref), left = (p.mark - stop) * dir;
    return total > 0 && left > 0 && left / total < 0.25;
  });
  const talk: Record<AgentId, Line[]> = { bark: [], max: [], nova: [], quant: [], atlas: [] };
  if (sig && sig.action !== "ESPERAR")
    talk.bark.push({ urgent: true, text: `${sig.action} en ${px(sig.entry_low)}–${px(sig.entry_high)}, SL ${px(sig.stop_loss)}. Yo no opero solo: confírmalo tú.`, href: "/dashboard", cta: "Revisar orden" });
  if (live.price) talk.bark.push({ text: `BTC a ${px(live.price.last)} $.` });
  if (sig?.action === "ESPERAR") talk.bark.push({ text: "Sin setup claro: toca esperar." });
  const lv = sig?.levels_to_watch?.[0];
  if (lv) talk.bark.push({ text: `Vigilo ${lv.kind} en ${px(lv.price)} (${lv.tf}).` });

  if (!ok) talk.max.push({ urgent: true, text: `No llegan datos en vivo${live.reason ? ` (${live.reason})` : ""}. Arranca el backend en el puerto 8000.` });
  if (svc.failed) talk.max.push({ urgent: true, text: `${svc.failed} servicio(s) de datos caído(s). Míralo en Ajustes.`, href: "/settings", cta: "Ver Ajustes" });
  if (llm && llm.status !== "configurado")
    talk.max.push({ urgent: true, text: "Falta la API Key de la IA para que BARK pueda conversar. Añádela en Settings.", href: "/settings", cta: "Ir a Settings" });
  if (svc.total) talk.max.push({ text: `${svc.ok} de ${svc.total} servicios conectados.` });
  talk.max.push({ text: "Estamos en PAPER: ninguna orden es real. LIVE sigue apagado." });

  const fg = snap.data?.fear_greed;
  if (fg) talk.nova.push({ text: `Fear & Greed en ${fg.value} (${fg.label}).` });
  if (snap.data?.price) talk.nova.push({ text: `BTC ${pct(snap.data.price.change_24h_pct)} en 24 h.` });
  talk.nova.push({ text: "Las noticias aún no están conectadas (fase 8)." });

  if (acc?.halted) talk.quant.push({ urgent: true, text: "Stop de emergencia activo. Pulsa «Reanudar» cuando quieras volver a operar.", href: "/trades", cta: "Active Trades" });
  for (const p of nearSl.slice(0, 1))
    talk.quant.push({ urgent: true, text: `La posición #${p.id} está cerca del SL. Decide tú: aguantar, reducir o cerrar.`, href: "/trades", cta: "Ver posición" });
  if ((dayLossUsed ?? 0) > 70)
    talk.quant.push({ urgent: true, text: `Llevas usado el ${Math.round(dayLossUsed!)} % del límite de pérdida diaria. Yo pararía por hoy.`, href: "/portfolio", cta: "Ver cartera" });
  if (acc) {
    talk.quant.push({ text: `Exposición: ${usd(acc.exposure, 0)} USDT.` });
    talk.quant.push({ text: `Riesgo máximo por operación: ${acc.risk.max_risk_per_trade_pct} %. Ni un pelo más.` });
  }

  const st = history.data?.stats;
  if (st) talk.atlas.push({ text: st.trades ? `${st.trades} ${st.trades === 1 ? "operación cerrada" : "operaciones cerradas"}, win rate ${Math.round(st.win_rate ?? 0)} %.` : "Aún no hay operaciones cerradas que analizar." });
  if (st?.trades) talk.atlas.push({ text: `PnL neto acumulado: ${st.net_pnl >= 0 ? "+" : ""}${usd(st.net_pnl)} $.` });
  if (acc?.positions.length) talk.atlas.push({ text: `Tienes ${acc.positions.length} posición(es) abierta(s).` });

  const data: OfficeData = {
    last: live.price?.last ?? null, history: hist,
    fng: snap.data?.fear_greed ?? null, equity: acc?.equity ?? null, dayLossUsedPct: dayLossUsed,
    winRate: history.data?.stats.win_rate ?? null, trades: history.data?.stats.trades ?? 0,
    results: (history.data?.closed_positions ?? []).map((p) => p.net_pnl).reverse(),
    servicesOk: svc.ok, servicesTotal: svc.total, signal: bark.signal?.action ?? null,
    states: Object.fromEntries(Object.entries(status).map(([k, v]) => [k, v[0]])) as Record<AgentId, AgentState>,
    talk, selected: sel,
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="mx-auto w-full max-w-[1400px] rounded-2xl border border-line bg-[#aeb9e3] p-2 shadow-[0_0_40px_#5ef2c61a]">
        <Office data={data} onSelect={setSel} />
      </div>
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex min-w-0 flex-col gap-4">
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
    </div>
  );
}
