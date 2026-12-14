"use client";
import { useState } from "react";
import { ApiError, post } from "@/lib/api";
import { ago, useHQ, useHQFetch, type Approval, type Step, type Task } from "@/lib/hq";
import { NewTask, Steps, TaskBadge } from "@/components/hq/AgentPanel";
import { AgentName, Demo, Empty, PageHead } from "@/components/hq/ui";

const FILTERS: [string, string][] = [["open", "Abiertas"], ["completed", "Completadas"], ["failed", "Fallidas"], ["cancelled", "Canceladas"], ["", "Todas"]];
type Detail = Task & { steps_detail: Step[]; approvals: Approval[]; subtasks: Task[] };

function TaskDetail({ id }: { id: number }) {
  const { data } = useHQFetch<Detail>(`/hq/tasks/${id}`);
  if (!data) return <p className="text-xs text-mut">Cargando…</p>;
  return (
    <div className="mt-3 flex flex-col gap-3 border-t border-white/[.06] pt-3">
      {data.description && <p className="whitespace-pre-wrap text-xs text-ink/80">{data.description}</p>}
      {(data.result || data.error) && <div><div className="label mb-1">{data.error ? "Error" : "Resultado"}</div><p className={`whitespace-pre-wrap text-sm ${data.error ? "text-down" : ""}`}>{data.result ?? data.error}</p></div>}
      <div><div className="label mb-1">Pasos ({data.steps} llamadas al modelo)</div><Steps steps={data.steps_detail} /></div>
      {data.subtasks.length > 0 && <div><div className="label mb-1">Ayuda pedida a otros agentes</div>
        <ul className="space-y-1 text-xs">{data.subtasks.map((s) => <li key={s.id} className="flex items-center gap-2">#{s.id} {s.title} → {s.agent_id} <TaskBadge s={s.status} /></li>)}</ul></div>}
    </div>
  );
}

export default function TasksPage() {
  const { data: hq, agent } = useHQ();
  const [status, setStatus] = useState("open");
  const [who, setWho] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const q = new URLSearchParams({ ...(status && { status }), ...(who && { agent_id: who }), limit: "200" });
  const { data, reload } = useHQFetch<Task[]>(`/hq/tasks?${q}`);
  const act = async (path: string) => { try { setErr(null); await post(path); reload(); } catch (e) { setErr(e instanceof ApiError ? e.errors.join(" ") : String(e)); } };
  return (
    <div>
      <PageHead title="Tasks" sub={hq && !hq.ai.configured ? "La IA no está conectada: las tareas esperan en cola hasta que añadas tu API Key." : "Trabajo asignado a los agentes."} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-0.5 rounded-lg border border-white/[.06] p-0.5 text-xs">
              {FILTERS.map(([v, l]) => <button key={v} onClick={() => setStatus(v)} className={`rounded-md px-2.5 py-1.5 ${status === v ? "bg-white/10" : "text-mut hover:text-ink"}`}>{l}</button>)}
            </div>
            <select className="field !min-h-8 !w-auto text-xs" value={who} onChange={(e) => setWho(e.target.value)} aria-label="Filtrar por agente">
              <option value="">Todos los agentes</option>{hq?.agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          {err && <p className="text-xs text-down">{err}</p>}
          {data?.length ? data.map((t) => (
            <div key={t.id} className="hq-card p-3">
              <div className="flex flex-wrap items-center gap-3">
                <AgentName a={agent(t.agent_id)} />
                <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(open === t.id ? null : t.id)} aria-expanded={open === t.id}>
                  <b className="block truncate text-sm">{t.title}</b>
                  <span className="text-[11px] text-mut">#{t.id} · {ago(t.created_at)} · por {t.created_by}{t.priority === 1 ? " · prioridad alta" : t.priority === 3 ? " · prioridad baja" : ""}</span>
                </button>
                {t.demo && <Demo />}
                <TaskBadge s={t.status} />
                {["pending", "running", "waiting_approval"].includes(t.status) && !t.demo && <button className="text-xs text-down hover:underline" onClick={() => act(`/hq/tasks/${t.id}/cancel`)}>Cancelar</button>}
                {["failed", "cancelled"].includes(t.status) && !t.demo && <button className="text-xs text-sky hover:underline" onClick={() => act(`/hq/tasks/${t.id}/retry`)}>Reintentar</button>}
              </div>
              {open === t.id && <TaskDetail id={t.id} />}
            </div>
          )) : <Empty>{data ? "No hay tareas con este filtro." : "Cargando…"}</Empty>}
        </div>
        <div className="hq-card h-fit p-4 lg:sticky lg:top-20">
          <h2 className="mb-3 text-sm font-semibold">Nueva tarea</h2>
          <NewTask onDone={reload} />
          <p className="mt-3 text-[11px] leading-relaxed text-mut">También puedes asignar tareas hablando con el chat de IA. Las acciones sensibles que un agente quiera hacer durante una tarea te llegarán como aprobación.</p>
        </div>
      </div>
    </div>
  );
}
