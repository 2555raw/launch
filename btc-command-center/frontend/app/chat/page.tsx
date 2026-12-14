"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api, post } from "@/lib/api";
import { ago, useHQ } from "@/lib/hq";

type Conv = { id: number; title: string; updated_at: number };
type Turn = { id: number | string; role: "user" | "assistant"; text: string; tools: { name: string; label: string }[]; ts: number; pending?: boolean; error?: string };

const SUGGEST = [
  "¿Cómo está la oficina ahora mismo?",
  "Asigna a NOVA un resumen del mercado cripto de hoy",
  "¿Qué dice el motor de señales de BTC?",
  "¿Hay algo esperando mi aprobación?",
];

/** Lee la respuesta en streaming (Server-Sent Events) del backend. */
async function* sse(path: string, body: unknown): AsyncGenerator<Record<string, unknown>> {
  const r = await fetch(`/api${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok || !r.body) {
    const j = await r.json().catch(() => null);
    throw new ApiError(r.status, j?.detail?.errors ?? [`Error ${r.status}`]);
  }
  const reader = r.body.getReader(), dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
      const line = chunk.split("\n").find((l) => l.startsWith("data: "));
      if (line) yield JSON.parse(line.slice(6));
    }
  }
}

export default function ChatPage() {
  const { data: hq } = useHQ();
  const [convs, setConvs] = useState<Conv[]>([]);
  const [cid, setCid] = useState<number | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [tools, setTools] = useState<string[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const created = useRef<number | null>(null); // conversación recién creada al enviar: no recargar su historial vacío
  const configured = !!hq?.ai.configured;

  const loadConvs = useCallback(async () => { try { setConvs(await api<Conv[]>("/hq/chat")); } catch (e) { setErr(e instanceof ApiError ? e.errors.join(" ") : String(e)); } }, []);
  useEffect(() => { loadConvs(); }, [loadConvs]);
  useEffect(() => {
    if (cid == null) { setTurns([]); return; }
    if (created.current === cid) { created.current = null; return; }
    api<{ turns: Turn[] }>(`/hq/chat/${cid}`).then((d) => setTurns(d.turns)).catch(() => setCid(null));
  }, [cid]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [turns, tools]);

  const send = async (text: string) => {
    text = text.trim();
    if (!text || busy) return;
    setErr(null); setBusy(true); setTools([]);
    let id = cid;
    try {
      if (id == null) { const c = await post<Conv>("/hq/chat", {}); id = c.id; created.current = c.id; setCid(c.id); }
      const now = Date.now() / 1000;
      setTurns((t) => [...t, { id: "u" + now, role: "user", text, tools: [], ts: now, pending: true },
        { id: "a" + now, role: "assistant", text: "", tools: [], ts: now, pending: true }]);
      setInput("");
      for await (const ev of sse(`/hq/chat/${id}/messages`, { message: text })) {
        if (ev.type === "text") setTurns((t) => {
          const l = t[t.length - 1];
          if (!l || l.role !== "assistant" || !l.pending) return t;
          return [...t.slice(0, -1), { ...l, text: l.text + String(ev.text) }];
        });
        else if (ev.type === "tool") setTools((x) => [...x, String(ev.label)]);
        else if (ev.type === "error") throw new ApiError(0, [String(ev.message)]);
        else if (ev.type === "done") {
          const d = await api<{ turns: Turn[] }>(`/hq/chat/${id}`);
          setTurns(d.turns);
        }
      }
      loadConvs();
    } catch (e) {
      setErr(e instanceof ApiError ? e.errors.join(" ") : String(e));
      setTurns((t) => t.filter((x) => !x.pending || x.role === "user").map((x) => (x.pending ? { ...x, error: "No enviado" } : x)));
      setInput(text);
    } finally { setBusy(false); setTools([]); }
  };

  const remove = async (id: number) => { await api(`/hq/chat/${id}`, { method: "DELETE" }); if (id === cid) setCid(null); loadConvs(); };

  return (
    <div className="grid h-[calc(100vh-128px)] min-h-[480px] gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="hidden min-h-0 flex-col gap-2 lg:flex">
        <button className="btn btn-neon !min-h-9" onClick={() => { setCid(null); setErr(null); ta.current?.focus(); }}>+ Nueva conversación</button>
        <div className="hq-scroll flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
          {convs.map((c) => (
            <div key={c.id} className={`group flex items-center rounded-lg ${cid === c.id ? "bg-white/[.06]" : "hover:bg-white/[.03]"}`}>
              <button className="min-w-0 flex-1 px-3 py-2 text-left" onClick={() => setCid(c.id)}>
                <span className="block truncate text-sm">{c.title}</span><span className="text-[10px] text-mut">{ago(c.updated_at)}</span>
              </button>
              <button className="px-2 text-xs text-mut opacity-0 group-hover:opacity-100 hover:text-down focus:opacity-100" aria-label={`Borrar «${c.title}»`} onClick={() => remove(c.id)}>✕</button>
            </div>
          ))}
          {!convs.length && <p className="px-3 text-xs text-mut">Sin conversaciones.</p>}
        </div>
      </aside>
      <section className="hq-card flex min-h-0 flex-col overflow-hidden">
        <div className="flex items-center gap-2 border-b border-white/[.06] px-4 py-2.5">
          <h1 className="min-w-0 flex-1 truncate text-sm font-semibold">{convs.find((c) => c.id === cid)?.title ?? "AI Chat"}</h1>
          <button className="btn !min-h-8 text-xs lg:hidden" onClick={() => setCid(null)}>Nueva</button>
          {hq && <span className={`text-[11px] ${configured ? "text-up" : "text-mut"}`}>{configured ? `● ${hq.ai.model}` : "○ no conectada"}</span>}
        </div>
        <div className="hq-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5">
          {!turns.length && (
            <div className="mx-auto mt-6 flex max-w-lg flex-col items-center gap-4 text-center">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-neon to-[#2a8f86] font-pixel text-xl text-[#06201a]">H</span>
              <div>
                <h2 className="font-semibold">Coordinador del HQ</h2>
                <p className="mt-1 text-sm text-mut">Pregunta por el estado de la oficina, asigna tareas o da instrucciones a los agentes. No puede aprobar nada por ti.</p>
              </div>
              {!configured ? (
                <p className="rounded-xl border border-white/10 bg-white/[.03] p-3 text-sm text-mut">La IA no está conectada. <Link href="/settings" className="text-neon underline">Añade tu API Key en Settings</Link> para usar el chat.</p>
              ) : (
                <div className="grid w-full gap-2 sm:grid-cols-2">
                  {SUGGEST.map((s) => <button key={s} className="rounded-xl border border-white/[.07] p-3 text-left text-xs text-ink/85 hover:border-white/20" onClick={() => send(s)}>{s}</button>)}
                </div>
              )}
            </div>
          )}
          <div className="mx-auto flex max-w-3xl flex-col gap-4">
            {turns.map((t, k) => (
              <div key={t.id} className={`flex ${t.role === "user" ? "justify-end" : ""}`}>
                <div className={t.role === "user" ? "max-w-[85%] rounded-2xl rounded-br-md bg-white/[.07] px-3.5 py-2 text-sm" : "w-full text-sm leading-relaxed"}>
                  {t.role === "assistant" && t.tools.length > 0 && (
                    <div className="mb-1.5 flex flex-wrap gap-1">{t.tools.map((x, i) => <span key={i} className="rounded-full border border-sky/30 px-2 py-0.5 text-[10px] text-sky">{x.label}</span>)}</div>
                  )}
                  {t.role === "assistant" && t.pending && k === turns.length - 1 && tools.length > 0 && (
                    <div className="mb-1.5 flex flex-wrap gap-1">{tools.map((x, i) => <span key={i} className="rounded-full border border-sky/30 px-2 py-0.5 text-[10px] text-sky">{x}…</span>)}</div>
                  )}
                  <p className="whitespace-pre-wrap">{t.text}{t.pending && t.role === "assistant" && <span className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 animate-pulse bg-neon" />}</p>
                  {t.error && <p className="mt-1 text-[11px] text-down">{t.error}</p>}
                </div>
              </div>
            ))}
            <div ref={end} />
          </div>
        </div>
        <form className="border-t border-white/[.06] p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
          {err && <p className="mb-2 text-xs text-down">{err}</p>}
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <textarea ref={ta} rows={1} className="field max-h-40 min-h-[44px] resize-none py-2.5 text-sm" maxLength={8000} disabled={!configured}
              placeholder={configured ? "Escribe una instrucción o pregunta…  (Enter envía, Shift+Enter salto)" : "Conecta la IA en Settings para escribir"}
              value={input} onChange={(e) => setInput(e.target.value)} aria-label="Mensaje"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }} />
            <button className="btn btn-neon !min-h-[44px]" disabled={!configured || busy || !input.trim()}>{busy ? "…" : "Enviar"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
