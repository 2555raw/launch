"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useHQ, useHQFetch, type Activity } from "@/lib/hq";
import { Demo, Empty, PageHead } from "@/components/hq/ui";

const KIND: Record<string, string> = {
  task_created: "Tarea", task_started: "Inicio", task_done: "Completada", task_failed: "Fallo", task_cancelled: "Cancelada",
  approval_requested: "Aprobación", approval_approved: "Aprobada", approval_executed: "Ejecutada", approval_rejected: "Rechazada",
  approval_failed: "Fallo", message: "Mensaje", memory: "Memoria", profile: "Perfil", knowledge: "Conocimiento", settings: "Ajustes",
  validation: "Validación", chat: "Chat",
};

export default function ActivityPage() {
  const { data: hq, agent } = useHQ();
  const [who, setWho] = useState("");
  const { data } = useHQFetch<Activity[]>(`/hq/activity?limit=150${who ? `&agent_id=${who}` : ""}`);
  const [older, setOlder] = useState<Activity[]>([]);
  const [end, setEnd] = useState(false);
  useEffect(() => { setOlder([]); setEnd(false); }, [who]);
  const list = [...(data ?? []), ...older];
  const more = async () => {
    const last = list[list.length - 1];
    if (!last) return;
    const r = await api<Activity[]>(`/hq/activity?limit=150&before=${last.id}${who ? `&agent_id=${who}` : ""}`);
    setOlder((o) => [...o, ...r]); if (r.length < 150) setEnd(true);
  };
  const byDay: Record<string, Activity[]> = {};
  for (const a of list) (byDay[new Date(a.ts * 1000).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })] ??= []).push(a);
  return (
    <div className="max-w-4xl">
      <PageHead title="Activity" sub="Registro de todo lo que pasa en la oficina.">
        <select className="field !min-h-8 !w-auto text-xs" value={who} onChange={(e) => setWho(e.target.value)} aria-label="Filtrar por agente">
          <option value="">Toda la oficina</option>{hq?.agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </PageHead>
      {!list.length ? <Empty>{data ? "Sin actividad todavía." : "Cargando…"}</Empty> : Object.entries(byDay).map(([day, items]) => (
        <section key={day} className="mb-5">
          <h2 className="mb-2 text-xs font-semibold tracking-wide text-mut uppercase">{day}</h2>
          <ol className="hq-card divide-y divide-white/[.04]">
            {items.map((a) => {
              const ag = agent(a.agent_id);
              return (
                <li key={a.id} className="flex items-start gap-3 px-3 py-2 text-sm">
                  <span className="num w-12 shrink-0 pt-0.5 text-[11px] text-mut">{new Date(a.ts * 1000).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}</span>
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: ag?.color ?? "#8a90ad" }} />
                  <span className="w-24 shrink-0 text-xs font-medium" style={{ color: ag?.color }}>{ag?.name ?? "Sistema"}</span>
                  <span className="min-w-0 flex-1 text-ink/85">{a.message}</span>
                  {a.demo && <Demo />}
                  <span className="hidden shrink-0 rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-mut sm:inline">{KIND[a.kind] ?? a.kind}</span>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      {list.length >= 150 && !end && <button className="btn" onClick={more}>Cargar más</button>}
    </div>
  );
}
