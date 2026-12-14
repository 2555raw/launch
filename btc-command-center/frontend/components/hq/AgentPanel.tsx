"use client";
import Link from "next/link";
import { useState } from "react";
import { ApiError, api, post } from "@/lib/api";
import { TASK_STATUS, ago, useHQ, useHQFetch, type Activity, type Agent, type Approval, type Message, type Step, type Task } from "@/lib/hq";
import { Avatar, Demo, Empty, StatePill } from "./ui";

type Detail = Agent & {
  pending_tasks: Task[]; history: Task[]; activity: Activity[]; messages: Message[]; approvals: Approval[];
  current_task: (Task & { steps_detail: Step[] }) | null; available_tool_groups: Record<string, string>;
};

export function TaskBadge({ s }: { s: string }) {
  const v = TASK_STATUS[s] ?? { label: s, cls: "text-mut border-line" };
  return <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${v.cls}`}>{v.label}</span>;
}

export function Steps({ steps }: { steps: Step[] }) {
  if (!steps.length) return <p className="text-xs text-mut">Todavía sin pasos.</p>;
  return (
    <ol className="space-y-1.5 border-l border-white/10 pl-3 text-xs">
      {steps.map((s, i) => (
        <li key={i} className="relative">
          <span className={`absolute top-1.5 -left-[15px] h-1.5 w-1.5 rounded-full ${s.kind === "tool" ? "bg-sky" : s.kind === "result" ? (s.error ? "bg-down" : "bg-up") : "bg-mut"}`} />
          {s.kind === "text" && <p className="whitespace-pre-wrap text-ink/90">{s.text}</p>}
          {s.kind === "tool" && <p className="text-sky">{s.label} <code className="text-[10px] text-mut">{s.name}</code></p>}
          {s.kind === "result" && <p className={`line-clamp-3 font-mono text-[10px] ${s.error ? "text-down" : "text-mut"}`}>{s.text}</p>}
        </li>
      ))}
    </ol>
  );
}

export function NewTask({ agentId, onDone }: { agentId?: string; onDone?: () => void }) {
  const { data, refresh } = useHQ();
  const [f, setF] = useState({ agent_id: agentId ?? "", title: "", description: "", priority: 2 });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const t = await post<Task>("/hq/tasks", { ...f, agent_id: agentId ?? f.agent_id });
      setF((x) => ({ ...x, title: "", description: "" }));
      setMsg({ ok: true, text: data?.ai.configured ? `Tarea #${t.id} asignada.` : `Tarea #${t.id} en cola: empezará cuando conectes la IA en Settings.` });
      refresh(); onDone?.();
    } catch (err) { setMsg({ ok: false, text: err instanceof ApiError ? err.errors.join(" ") : String(err) }); }
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      {!agentId && (
        <select className="field !min-h-9 text-sm" required value={f.agent_id} onChange={(e) => setF({ ...f, agent_id: e.target.value })} aria-label="Agente">
          <option value="">Elige agente…</option>
          {data?.agents.filter((a) => a.enabled).map((a) => <option key={a.id} value={a.id}>{a.name} · {a.specialty}</option>)}
        </select>
      )}
      <input className="field !min-h-9 text-sm" required maxLength={200} placeholder="Título de la tarea" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} aria-label="Título" />
      <textarea className="field min-h-[64px] py-2 text-sm" maxLength={8000} placeholder="Detalles (opcional)" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} aria-label="Detalles" />
      <div className="flex gap-2">
        <select className="field !min-h-9 !w-auto text-sm" value={f.priority} onChange={(e) => setF({ ...f, priority: Number(e.target.value) })} aria-label="Prioridad">
          <option value={1}>Prioridad alta</option><option value={2}>Prioridad normal</option><option value={3}>Prioridad baja</option>
        </select>
        <button className="btn btn-neon !min-h-9 flex-1">Asignar tarea</button>
      </div>
      {msg && <p className={`text-xs ${msg.ok ? "text-up" : "text-down"}`}>{msg.text}</p>}
    </form>
  );
}

const TABS = ["Info", "Tareas", "Historial", "Actividad", "Memoria"] as const;

export function AgentPanel({ id, onClose }: { id: string; onClose?: () => void }) {
  const { data: d, error, reload } = useHQFetch<Detail>(`/hq/agents/${id}`);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Info");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  if (!d) return <div className="hq-card p-4 text-sm text-mut">{error ?? "Cargando agente…"}</div>;
  const act = async (fn: () => Promise<unknown>) => { try { setErr(null); await fn(); reload(); } catch (e) { setErr(e instanceof ApiError ? e.errors.join(" ") : String(e)); } };
  return (
    <div className="hq-card hq-pop flex max-h-[calc(100vh-140px)] flex-col overflow-hidden">
      <div className="flex items-start gap-3 border-b border-white/[.06] p-4" style={{ background: `linear-gradient(120deg, ${d.color}14, transparent 60%)` }}>
        <Avatar id={d.id} look={d.look} color={d.color} size={48} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold" style={{ color: d.color }}>{d.name}</h2>
            <StatePill state={d.enabled ? d.status : "Idle"} demo={d.status_demo} />
          </div>
          <p className="text-sm text-mut">{d.specialty}{!d.enabled && " · desactivado"}</p>
          {d.status_detail && <p className="mt-1 line-clamp-2 text-xs text-ink/70">{d.status_detail}</p>}
        </div>
        {onClose && <button className="rounded-md p-1 text-mut hover:bg-white/5 hover:text-ink" onClick={onClose} aria-label="Cerrar panel">✕</button>}
      </div>
      <div className="flex gap-1 overflow-x-auto border-b border-white/[.06] px-3 [scrollbar-width:none]" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`shrink-0 border-b-2 px-2.5 py-2 text-xs font-medium transition ${tab === t ? "border-neon text-ink" : "border-transparent text-mut hover:text-ink"}`}>
            {t}{t === "Tareas" && d.pending_tasks.length ? ` · ${d.pending_tasks.length}` : ""}
          </button>
        ))}
      </div>
      <div className="hq-scroll flex-1 overflow-y-auto p-4 text-sm">
        {err && <p className="mb-2 text-xs text-down">{err}</p>}
        {tab === "Info" && (
          <div className="flex flex-col gap-4">
            <Field label="Función">{d.function || <span className="text-mut">Por asignar. Defínela en Agents sin tocar código.</span>}</Field>
            <Field label="Personalidad">{d.personality || <span className="text-mut">—</span>}</Field>
            <Field label="Herramientas">
              <div className="flex flex-wrap gap-1">
                <span className="rounded bg-white/5 px-1.5 py-0.5 text-[11px]">base</span>
                {d.tools.map((g) => <span key={g} className="rounded bg-white/5 px-1.5 py-0.5 text-[11px]">{g}</span>)}
              </div>
            </Field>
            <Field label="Tarea actual">
              {d.current_task ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2"><b className="text-sm">{d.current_task.title}</b><TaskBadge s={d.current_task.status} /></div>
                  <Steps steps={d.current_task.steps_detail} />
                </div>
              ) : <span className="text-mut">Ninguna</span>}
            </Field>
            {d.approvals.filter((a) => a.status === "pending").length > 0 && (
              <Link href="/approvals" className="rounded-lg border border-pink/40 bg-pink/10 p-2 text-xs text-pink">Tiene solicitudes de aprobación pendientes → Approvals</Link>
            )}
            <Link href={`/agents?id=${d.id}`} className="btn !min-h-9 inline-grid w-fit place-items-center text-xs">Editar perfil, instrucciones y herramientas</Link>
          </div>
        )}
        {tab === "Tareas" && (
          <div className="flex flex-col gap-4">
            <NewTask agentId={d.id} onDone={reload} />
            {d.pending_tasks.length ? d.pending_tasks.map((t) => (
              <div key={t.id} className="rounded-lg border border-white/[.06] p-2.5">
                <div className="flex items-center gap-2"><b className="min-w-0 flex-1 truncate">{t.title}</b>{t.demo && <Demo />}<TaskBadge s={t.status} /></div>
                {t.description && <p className="mt-1 line-clamp-2 text-xs text-mut">{t.description}</p>}
                <div className="mt-1.5 flex items-center gap-2 text-[11px] text-mut">
                  <span>#{t.id} · {ago(t.created_at)} · por {t.created_by}</span>
                  <button className="ml-auto text-down hover:underline" onClick={() => act(() => post(`/hq/tasks/${t.id}/cancel`))}>Cancelar</button>
                </div>
              </div>
            )) : <Empty>Sin tareas pendientes.</Empty>}
          </div>
        )}
        {tab === "Historial" && (
          <div className="flex flex-col gap-2">
            {d.history.length ? d.history.map((t) => (
              <details key={t.id} className="rounded-lg border border-white/[.06] p-2.5">
                <summary className="flex cursor-pointer list-none items-center gap-2">
                  <b className="min-w-0 flex-1 truncate">{t.title}</b>{t.demo && <Demo />}<TaskBadge s={t.status} />
                </summary>
                <p className={`mt-2 whitespace-pre-wrap text-xs ${t.error ? "text-down" : "text-ink/85"}`}>{t.result ?? t.error ?? "—"}</p>
                <p className="mt-1 text-[11px] text-mut">#{t.id} · {t.finished_at ? ago(t.finished_at) : ""} · {t.steps} pasos</p>
              </details>
            )) : <Empty>Aún no ha terminado ninguna tarea.</Empty>}
          </div>
        )}
        {tab === "Actividad" && (
          <div className="flex flex-col gap-3">
            <ul className="space-y-1.5">
              {d.activity.length ? d.activity.map((a) => (
                <li key={a.id} className="flex gap-2 text-xs"><span className="w-16 shrink-0 text-mut">{ago(a.ts)}</span><span className="min-w-0">{a.message}{a.demo && <> <Demo /></>}</span></li>
              )) : <Empty>Sin actividad todavía.</Empty>}
            </ul>
            {d.messages.length > 0 && (
              <div>
                <h3 className="label mb-1">Mensajes</h3>
                <ul className="space-y-1.5">{d.messages.map((m) => (
                  <li key={m.id} className="rounded-lg bg-white/[.03] p-2 text-xs"><b>{m.sender}</b> → <b>{m.recipient}</b> <span className="text-mut">· {ago(m.ts)}</span><p className="mt-0.5 text-ink/85">{m.content}</p></li>
                ))}</ul>
              </div>
            )}
          </div>
        )}
        {tab === "Memoria" && (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-mut">Notas que el agente lee al empezar cada tarea. Las guardas tú o él mismo con su herramienta; no es aprendizaje automático.</p>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (note.trim()) act(async () => { await post(`/hq/agents/${d.id}/memory`, { text: note }); setNote(""); }); }}>
              <input className="field !min-h-9 text-sm" maxLength={1000} placeholder="Nueva nota" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Nueva nota" />
              <button className="btn !min-h-9">Guardar</button>
            </form>
            {(d.memory ?? []).length ? [...(d.memory ?? [])].map((m, i) => ({ m, i })).reverse().map(({ m, i }) => (
              <div key={i} className="flex gap-2 rounded-lg bg-white/[.03] p-2 text-xs">
                <p className="min-w-0 flex-1">{m.text}<span className="block text-[10px] text-mut">{m.source} · {ago(m.ts)}</span></p>
                <button className="text-mut hover:text-down" aria-label="Borrar nota" onClick={() => act(() => api(`/hq/agents/${d.id}/memory/${i}`, { method: "DELETE" }))}>✕</button>
              </div>
            )) : <Empty>Sin notas.</Empty>}
          </div>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><div className="label mb-1">{label}</div><div className="text-sm leading-relaxed">{children}</div></div>;
}
