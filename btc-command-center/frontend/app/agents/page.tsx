"use client";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useHQ, useHQFetch, type Agent } from "@/lib/hq";
import { AgentPanel } from "@/components/hq/AgentPanel";
import { Avatar, PageHead, StatePill } from "@/components/hq/ui";

type Full = Agent & { available_tool_groups: Record<string, string> };
const TEXT: [keyof Agent, string, number, string][] = [
  ["specialty", "Especialidad", 80, "Ej.: Research, Legal, Marketing… (o «Por asignar»)"],
  ["function", "Función", 2000, "Qué hace este agente y de qué es responsable"],
  ["instructions", "Instrucciones", 8000, "Cómo debe trabajar, qué debe evitar, formato de sus resultados…"],
  ["personality", "Personalidad", 2000, "Tono y carácter"],
];

function Editor({ id }: { id: string }) {
  const { refresh } = useHQ();
  const { data, reload } = useHQFetch<Full>(`/hq/agents/${id}`);
  const [f, setF] = useState<Partial<Agent>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { if (data) setF({ name: data.name, specialty: data.specialty, function: data.function, instructions: data.instructions,
    personality: data.personality, color: data.color, tools: data.tools, enabled: data.enabled }); setMsg(null); }, [data?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!data) return <div className="hq-card p-4 text-sm text-mut">Cargando…</div>;
  const groups = Object.entries(data.available_tool_groups).filter(([g]) => g !== "base");
  const save = async () => {
    try {
      await api(`/hq/agents/${id}`, { method: "PATCH", body: JSON.stringify(f) });
      setMsg({ ok: true, text: "Guardado. Se aplica desde su próxima tarea." }); reload(); refresh();
    } catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? e.errors.join(" ") : String(e) }); }
  };
  return (
    <div className="hq-card flex flex-col gap-3 p-4 text-sm">
      <div className="flex items-center gap-3">
        <Avatar id={data.id} look={data.look} color={f.color ?? data.color} size={44} />
        <div className="grid flex-1 grid-cols-[1fr_auto] gap-2">
          <label className="flex flex-col gap-1"><span className="label">Nombre</span>
            <input className="field !min-h-9" maxLength={40} value={f.name ?? ""} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label className="flex flex-col gap-1"><span className="label">Color</span>
            <input type="color" className="h-9 w-14 cursor-pointer rounded-lg border border-line bg-transparent" value={f.color ?? "#5ef2c6"} onChange={(e) => setF({ ...f, color: e.target.value })} /></label>
        </div>
      </div>
      {TEXT.map(([k, label, max, ph]) => (
        <label key={k} className="flex flex-col gap-1"><span className="label">{label}</span>
          {k === "specialty" ? <input className="field !min-h-9" maxLength={max} placeholder={ph} value={(f[k] as string) ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
            : <textarea className="field min-h-[72px] py-2 text-sm" maxLength={max} placeholder={ph} value={(f[k] as string) ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}
        </label>
      ))}
      <fieldset className="flex flex-col gap-1.5">
        <legend className="label mb-1">Herramientas (las básicas de oficina siempre están)</legend>
        {groups.map(([g, desc]) => (
          <label key={g} className="flex items-start gap-2 text-xs">
            <input type="checkbox" className="mt-0.5" checked={f.tools?.includes(g) ?? false}
              onChange={(e) => setF({ ...f, tools: e.target.checked ? [...(f.tools ?? []), g] : (f.tools ?? []).filter((x) => x !== g) })} />
            <span><b>{g}</b> — <span className="text-mut">{desc}</span></span>
          </label>
        ))}
      </fieldset>
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={f.enabled ?? true} onChange={(e) => setF({ ...f, enabled: e.target.checked })} /> Agente activo</label>
      <div className="flex items-center gap-3">
        <button className="btn btn-neon" onClick={save}>Guardar cambios</button>
        {msg && <span className={`text-xs ${msg.ok ? "text-up" : "text-down"}`}>{msg.text}</span>}
      </div>
    </div>
  );
}

export default function AgentsPage() {
  const { data } = useHQ();
  const [sel, setSel] = useState<string | null>(null);
  const [view, setView] = useState<"perfil" | "trabajo">("perfil");
  useEffect(() => { const id = new URLSearchParams(window.location.search).get("id"); if (id) setSel(id); }, []);
  const cur = sel ?? data?.agents[0]?.id ?? null;
  return (
    <div>
      <PageHead title="Agents" sub="10 agentes independientes. Sus especialidades y responsabilidades se definen aquí, sin tocar código." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="grid content-start gap-2 sm:grid-cols-2">
          {data?.agents.map((a) => (
            <button key={a.id} onClick={() => setSel(a.id)}
              className={`hq-card flex items-start gap-3 p-3 text-left ${cur === a.id ? "!border-white/25 bg-white/[.04]" : ""} ${a.enabled ? "" : "opacity-50"}`}>
              <Avatar id={a.id} look={a.look} color={a.color} size={40} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2"><b style={{ color: a.color }}>{a.name}</b><span className="truncate text-xs text-mut">{a.specialty}</span></div>
                <div className="mt-1"><StatePill state={a.enabled ? a.status : "Idle"} demo={a.status_demo} small /></div>
                <p className="mt-1 line-clamp-2 text-xs text-mut">{a.function || "Función por asignar"}</p>
              </div>
            </button>
          ))}
        </div>
        {cur && (
          <div className="flex flex-col gap-2 lg:sticky lg:top-20 lg:self-start">
            <div className="flex gap-1 self-start rounded-lg border border-white/[.06] p-0.5 text-xs">
              {(["perfil", "trabajo"] as const).map((v) => (
                <button key={v} onClick={() => setView(v)} className={`rounded-md px-3 py-1.5 ${view === v ? "bg-white/10 text-ink" : "text-mut"}`}>{v === "perfil" ? "Perfil" : "Trabajo y memoria"}</button>
              ))}
            </div>
            {view === "perfil" ? <Editor key={cur} id={cur} /> : <AgentPanel key={cur} id={cur} />}
          </div>
        )}
      </div>
    </div>
  );
}
