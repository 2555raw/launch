"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { sprite, type AgentLook } from "@/components/office/sprites";
import { RISK, STATE_STYLE, useHQ, type Agent, type Approval, type HQState } from "@/lib/hq";

export function Avatar({ id, look, size = 32, color }: { id: string; look: AgentLook; size?: number; color?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, 16, 16);
    g.drawImage(sprite(`av-${id}`, look, "front", 0, false), 0, 0, 16, 16, 0, 1, 16, 16);
  }, [id, look]);
  return (
    <span className="inline-grid shrink-0 place-items-center overflow-hidden rounded-lg border border-white/10"
      style={{ width: size, height: size, background: `linear-gradient(160deg, ${color ?? "#5ef2c6"}33, #0b0d16)` }}>
      <canvas ref={ref} width={16} height={16} className="pixel" style={{ width: size * 0.8, height: size * 0.8 }} aria-hidden />
    </span>
  );
}

export function StatePill({ state, demo, small }: { state: HQState; demo?: boolean; small?: boolean }) {
  const s = STATE_STYLE[state] ?? STATE_STYLE.Idle;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 ${small ? "py-0 text-[10px]" : "py-0.5 text-[11px]"} font-medium`}
      style={{ color: s.color, borderColor: `${s.color}55`, background: `${s.color}12` }}>
      <span className={`h-1.5 w-1.5 rounded-full ${state === "Working" || state === "Thinking" || state === "Waiting for Approval" ? "animate-pulse" : ""}`}
        style={{ background: s.color }} />
      {s.label}{demo && <span className="ml-0.5 rounded bg-amber/20 px-1 text-[9px] font-bold tracking-wide text-amber">DEMO</span>}
    </span>
  );
}

export const Demo = () => (
  <span className="rounded bg-amber/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-amber" title="Ejemplo del modo demo: no es trabajo real">DEMO</span>
);

export function AgentName({ a, sub = true }: { a: Agent | undefined; sub?: boolean }) {
  if (!a) return <span className="text-mut">—</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <Avatar id={a.id} look={a.look} color={a.color} size={26} />
      <span className="min-w-0 leading-tight">
        <b className="block truncate text-sm" style={{ color: a.color }}>{a.name}</b>
        {sub && <span className="block truncate text-[11px] text-mut">{a.specialty}</span>}
      </span>
    </span>
  );
}

/** Solicitud de aprobación con APROBAR / RECHAZAR. Las de riesgo alto piden una segunda confirmación. */
export function ApprovalCard({ ap, compact = false, mini = false, onDone }: { ap: Approval; compact?: boolean; mini?: boolean; onDone?: () => void }) {
  const { agent, decide } = useHQ();
  const a = agent(ap.agent_id);
  const [step, setStep] = useState<"idle" | "confirm" | "reject" | "busy">("idle");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const go = async (approve: boolean) => {
    setStep("busy");
    const e = await decide(ap, approve, approve ? undefined : note.trim() || undefined);
    setErr(e);
    setStep("idle");
    if (!e) onDone?.();
  };
  const risk = RISK[ap.risk] ?? RISK.medium;
  const params = Object.entries(ap.params ?? {}).filter(([, v]) => v !== null && v !== undefined && v !== "");
  return (
    <div className={`rounded-xl border bg-[#10131f]/95 shadow-2xl backdrop-blur ${ap.demo ? "border-amber/40" : "border-pink/50"} ${compact ? "p-3" : "p-4"}`}
      role="alertdialog" aria-label={`Aprobación pedida por ${a?.name ?? ap.agent_id}`}>
      <div className="flex items-start gap-2.5">
        {a && <Avatar id={a.id} look={a.look} color={a.color} size={compact ? 30 : 36} />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <b style={{ color: a?.color }}>{a?.name ?? ap.agent_id}</b>
            <span className="text-mut">quiere tu aprobación</span>
            <span className={`rounded px-1.5 py-0.5 font-semibold ${risk.cls}`}>{risk.label}</span>
            {ap.demo && <Demo />}
          </div>
          <p className={`mt-1 font-semibold leading-snug ${compact ? "text-[13px]" : "text-sm"}`}>{ap.summary}</p>
          {ap.reason && <p className={`mt-1 text-xs leading-snug text-mut ${mini ? "line-clamp-2" : ""}`}><span className="text-ink/70">Por qué:</span> {ap.reason}</p>}
          {!compact && params.length > 0 && (
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 rounded-lg bg-white/[.03] p-2 text-xs">
              {params.map(([k, v]) => (
                <div key={k} className="contents"><dt className="text-mut">{k}</dt><dd className="num break-all">{typeof v === "object" ? JSON.stringify(v) : String(v)}</dd></div>
              ))}
            </dl>
          )}
          {ap.demo && !mini && <p className="mt-1 text-[11px] text-amber/80">Ejemplo del modo demo: aprobarlo no ejecuta nada.</p>}
        </div>
      </div>
      {step === "reject" ? (
        <div className="mt-2.5 flex flex-col gap-2">
          <input className="field !min-h-9 text-sm" placeholder="Motivo (opcional, el agente lo leerá)" value={note} autoFocus
            onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go(false)} maxLength={1000} />
          <div className="flex gap-2">
            <button className="btn !min-h-9 flex-1 border-down/60 bg-down/15 text-down" onClick={() => go(false)}>Rechazar</button>
            <button className="btn !min-h-9" onClick={() => setStep("idle")}>Volver</button>
          </div>
        </div>
      ) : step === "confirm" ? (
        <div className="mt-2.5 rounded-lg border border-down/40 bg-down/10 p-2 text-xs">
          <p>Revisa el resumen. Al confirmar, el backend vuelve a validar la orden con precio fresco y la ejecuta en <b>PAPER</b>.</p>
          <div className="mt-2 flex gap-2">
            <button className="btn !min-h-9 flex-1 border-up/60 bg-up/20 text-up" onClick={() => go(true)}>Confirmar</button>
            <button className="btn !min-h-9" onClick={() => setStep("idle")}>Cancelar</button>
          </div>
        </div>
      ) : (
        <div className="mt-2.5 flex gap-2">
          <button className="btn !min-h-9 flex-1 border-up/50 bg-up/15 font-bold tracking-wide text-up hover:bg-up/25" disabled={step === "busy"}
            onClick={() => (ap.risk === "high" && !ap.demo ? setStep("confirm") : go(true))}>APROBAR</button>
          <button className="btn !min-h-9 flex-1 border-down/50 bg-down/10 font-bold tracking-wide text-down hover:bg-down/20" disabled={step === "busy"}
            onClick={() => setStep("reject")}>RECHAZAR</button>
        </div>
      )}
      {err && <p className="mt-2 text-xs text-down">{err}</p>}
    </div>
  );
}

/** Burbuja flotante con las aprobaciones pendientes (en todas las páginas). Una tarjeta a la vez; en el móvil empieza plegada. */
export function FloatingApprovals({ hideOnDesktop }: { hideOnDesktop: boolean }) {
  const { data, agent } = useHQ();
  const [open, setOpen] = useState(true);
  useEffect(() => { if (matchMedia("(max-width: 639px)").matches) setOpen(false); }, []);
  const list = data?.approvals ?? [];
  if (!list.length) return null;
  const first = list[0], a = agent(first.agent_id);
  return (
    <div className={`fixed right-3 bottom-12 z-50 flex w-[min(340px,calc(100vw-24px))] flex-col items-end gap-1.5 ${hideOnDesktop ? "sm:hidden" : ""}`} aria-live="polite">
      {open && (
        <div className="hq-pop relative w-full" key={first.id}>
          <button className="absolute top-1.5 right-2 z-10 rounded px-1 text-xs text-mut hover:text-ink" aria-label="Plegar (sigue pendiente)"
            title="Plegar (sigue pendiente en Approvals)" onClick={() => setOpen(false)}>—</button>
          <ApprovalCard ap={first} compact mini />
        </div>
      )}
      <div className="flex items-center gap-1.5">
        {!open && (
          <button onClick={() => setOpen(true)} className="hq-glow flex items-center gap-2 rounded-full border border-pink/50 bg-[#10131f]/95 py-1 pr-3 pl-1 text-xs shadow-xl backdrop-blur">
            {a && <Avatar id={a.id} look={a.look} color={a.color} size={22} />}
            <span><b style={{ color: a?.color }}>{a?.name}</b> pide tu aprobación</span>
          </button>
        )}
        {(list.length > 1 || !open) && (
          <Link href="/approvals" className="rounded-full bg-pink px-2.5 py-1 text-[11px] font-semibold text-white shadow-xl">
            {list.length} pendiente{list.length > 1 ? "s" : ""} →
          </Link>
        )}
      </div>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-mut">{children}</div>;
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] sm:text-[34px]">{title}</h1>
        {sub && <p className="mt-1 text-[15px] text-mut">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
