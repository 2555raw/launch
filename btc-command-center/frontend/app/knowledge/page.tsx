"use client";
import { useEffect, useState } from "react";
import { ApiError, api, post } from "@/lib/api";
import { ago, useHQ, useHQFetch } from "@/lib/hq";
import { Empty, PageHead } from "@/components/hq/ui";

type Doc = { id: number; title: string; tags: string[]; author: string; created_at: number; updated_at: number; content?: string; excerpt?: string };

export default function KnowledgePage() {
  const { agent } = useHQ();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => { const t = setTimeout(() => setQuery(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const { data: docs, reload } = useHQFetch<Doc[]>(`/hq/knowledge${query ? `?q=${encodeURIComponent(query)}` : ""}`);
  const [sel, setSel] = useState<number | "new" | null>(null);
  const [f, setF] = useState({ title: "", content: "", tags: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  useEffect(() => {
    setMsg(null); setConfirmDel(false);
    if (sel === "new") setF({ title: "", content: "", tags: "" });
    else if (sel != null) api<Doc>(`/hq/knowledge/${sel}`).then((d) => setF({ title: d.title, content: d.content ?? "", tags: d.tags.join(", ") })).catch(() => setSel(null));
  }, [sel]);
  const body = () => ({ title: f.title, content: f.content, tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean) });
  const err = (e: unknown) => setMsg({ ok: false, text: e instanceof ApiError ? e.errors.join(" ") : String(e) });
  const save = async () => {
    try {
      if (sel === "new") { const d = await post<Doc>("/hq/knowledge", body()); setSel(d.id); }
      else await api(`/hq/knowledge/${sel}`, { method: "PATCH", body: JSON.stringify(body()) });
      setMsg({ ok: true, text: "Guardado." }); reload();
    } catch (e) { err(e); }
  };
  const del = async () => { try { await api(`/hq/knowledge/${sel}`, { method: "DELETE" }); setSel(null); reload(); } catch (e) { err(e); } };
  return (
    <div>
      <PageHead title="Knowledge" sub="Documentos de la empresa que los agentes pueden buscar y leer. Si un agente quiere crear o borrar uno, te pide aprobación.">
        <button className="btn btn-neon !min-h-9" onClick={() => setSel("new")}>Nuevo documento</button>
      </PageHead>
      <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          <input className="field !min-h-9 text-sm" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar documentos" />
          {docs?.length ? docs.map((d) => (
            <button key={d.id} onClick={() => setSel(d.id)} className={`hq-card p-3 text-left ${sel === d.id ? "!border-white/25 bg-white/[.04]" : ""}`}>
              <b className="block truncate text-sm">{d.title}</b>
              <span className="line-clamp-2 text-xs text-mut">{d.excerpt}</span>
              <span className="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-mut">
                {d.tags.map((t) => <span key={t} className="rounded bg-white/5 px-1.5">{t}</span>)}
                <span className="ml-auto">{d.author === "user" ? "tú" : agent(d.author)?.name ?? d.author} · {ago(d.updated_at)}</span>
              </span>
            </button>
          )) : <Empty>{docs ? (query ? "Nada coincide con la búsqueda." : "Todavía no hay documentos. Crea el primero: procesos, reglas, contexto de la empresa…") : "Cargando…"}</Empty>}
        </div>
        {sel != null ? (
          <div className="hq-card flex flex-col gap-3 p-4">
            <input className="field text-base font-semibold" maxLength={200} placeholder="Título" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} aria-label="Título" />
            <input className="field !min-h-9 text-sm" placeholder="Etiquetas separadas por comas" value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} aria-label="Etiquetas" />
            <textarea className="field min-h-[360px] py-2 font-mono text-sm leading-relaxed" placeholder="Contenido…" value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} aria-label="Contenido" />
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn btn-neon" onClick={save} disabled={!f.title.trim()}>Guardar</button>
              {sel !== "new" && (confirmDel ? <><button className="btn btn-danger" onClick={del}>Sí, borrar</button><button className="btn" onClick={() => setConfirmDel(false)}>No</button></>
                : <button className="btn" onClick={() => setConfirmDel(true)}>Borrar</button>)}
              {msg && <span className={`text-xs ${msg.ok ? "text-up" : "text-down"}`}>{msg.text}</span>}
            </div>
          </div>
        ) : <div className="hidden lg:block"><Empty>Elige un documento o crea uno nuevo.</Empty></div>}
      </div>
    </div>
  );
}
