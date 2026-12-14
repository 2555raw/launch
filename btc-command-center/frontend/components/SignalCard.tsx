"use client";
import type { Signal } from "@/lib/types";
import { px } from "@/lib/api";

const time = (s: number | null) => (s ? new Date(s * 1000).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) : "—");

export function SignalCard({ s, compact = false }: { s: Signal; compact?: boolean }) {
  const col = s.action === "LONG" ? "text-up border-up" : s.action === "SHORT" ? "text-down border-down" : "text-amber border-amber";
  const trade = s.action !== "ESPERAR";
  const Row = ({ k, v, c = "" }: { k: string; v: React.ReactNode; c?: string }) => (
    <div className="flex justify-between gap-3 border-b border-line/60 py-1.5 text-sm">
      <span className="text-mut">{k}</span><span className={`num text-right ${c}`}>{v}</span>
    </div>
  );
  return (
    <div className={`panel border-l-4 p-4 ${col.split(" ")[1]}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className={`font-pixel text-3xl ${col.split(" ")[0]}`}>{s.action}</div>
        <div className="text-xs text-mut">
          {time(s.created_at)} · BTC {px(s.price)} · reglas {s.rules_version}
        </div>
      </div>
      <p className="mt-1 text-sm">{s.summary}</p>

      {trade && (
        <div className="mt-3 grid gap-x-6 sm:grid-cols-2">
          <div>
            <Row k="1. Dirección" v={s.action} c={col.split(" ")[0]} />
            <Row k="2. Zona de entrada" v={`${px(s.entry_low)} – ${px(s.entry_high)}`} />
            <Row k="3. Stop Loss" v={px(s.stop_loss)} c="text-down" />
            {s.take_profits.map((t, i) => <Row key={i} k={`${4 + i}. Take Profit ${i + 1}`} v={`${px(t)} (${s.rr[i]}R)`} c="text-up" />)}
            <Row k="7. Ratio R:R (TP2)" v={s.rr[1] ? `1 : ${s.rr[1]}` : "—"} />
          </div>
          <div>
            <Row k="8. Apalancamiento máx." v={`x${s.max_leverage}`} />
            <Row k="9. Confianza" v={`${s.confidence}/100`} />
            <Row k="10. Confirmación" v={s.confirm_tf} />
            <Row k="13. Riesgo estimado" v={s.risk?.note} />
            <Row k="14. Revisar a las" v={time(s.review_at)} />
          </div>
        </div>
      )}
      {trade && (
        <div className="mt-3 text-sm">
          <div className="label mb-1">11. Justificación técnica</div>
          <ul className="list-disc space-y-1 pl-5">{s.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
          <div className="label mt-3 mb-1">12. Invalidación</div>
          <p>{s.invalidation}</p>
        </div>
      )}

      {!compact && (
        <details className="mt-3" open={!trade}>
          <summary className="cursor-pointer text-sm text-mut">Comprobaciones ({s.checks.filter((c) => c.ok).length}/{s.checks.length} cumplidas)</summary>
          <ul className="mt-2 space-y-1 text-sm">
            {s.checks.map((c, i) => (
              <li key={i} className="flex gap-2">
                <span className={c.ok ? "text-up" : "text-down"}>{c.ok ? "✓" : "✗"}</span>
                <span><b className="font-semibold">{c.name}</b> <span className="text-mut">— {c.detail}</span></span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {!compact && s.levels_to_watch.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm text-mut">Niveles a vigilar</summary>
          <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
            {s.levels_to_watch.map((l, i) => (
              <li key={i} className="num">{px(l.price)}{l.price_high ? `–${px(l.price_high)}` : ""} <span className="text-mut">{l.kind} {l.tf}</span></li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
