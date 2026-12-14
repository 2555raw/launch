"use client";
import { useEffect, useRef, useState } from "react";
import { api, ApiError, post } from "@/lib/api";
import { AGENTS, type AgentId } from "@/lib/agents";

type Msg = { id: number; role: "user" | "assistant"; content: string; model?: string | null; ts: number };
type History = { configured: boolean; model: string | null; messages: Msg[] };

const SUGGEST: Record<AgentId, string[]> = {
  bark: ["¿Por qué la señal dice eso ahora mismo?", "¿Qué niveles vigilas en BTC?", "¿Qué tendría que pasar para entrar LONG?"],
  max: ["¿Qué servicios fallan o faltan?", "Resúmeme el estado de la oficina"],
  nova: ["¿Cómo está el sentimiento del mercado?", "¿Qué monedas se mueven más hoy?"],
  quant: ["¿Cuánto puedo arriesgar en la próxima operación?", "¿Cómo está mi riesgo ahora mismo?"],
  atlas: ["¿Cómo van mis operaciones?", "¿Es significativo mi win rate?"],
};

export function AgentChat({ id }: { id: AgentId }) {
  const a = AGENTS.find((x) => x.id === id)!;
  const [hist, setHist] = useState<History | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    setHist(null); setErr(null); setConfirmClear(false);
    api<History>(`/agents/${id}/chat`).then((h) => alive && setHist(h))
      .catch((e) => alive && setErr(e instanceof ApiError ? e.message : String(e)));
    return () => { alive = false; };
  }, [id]);

  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [hist?.messages.length, busy]);

  async function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true); setErr(null);
    const pending: Msg = { id: -Date.now(), role: "user", content: t, ts: Date.now() / 1000 };
    setHist((h) => h && { ...h, messages: [...h.messages, pending] });
    setDraft("");
    try {
      const r = await post<{ user: Msg; reply: Msg }>(`/agents/${id}/chat`, { message: t });
      setHist((h) => h && { ...h, messages: [...h.messages.filter((m) => m.id !== pending.id), r.user, r.reply] });
    } catch (e) {
      setHist((h) => h && { ...h, messages: h.messages.filter((m) => m.id !== pending.id) });
      setDraft(t);
      setErr(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    if (!confirmClear) { setConfirmClear(true); return; }
    try {
      await api(`/agents/${id}/chat`, { method: "DELETE" });
      setHist((h) => h && { ...h, messages: [] });
    } catch (e) { setErr(e instanceof ApiError ? e.message : String(e)); }
    setConfirmClear(false);
  }

  const off = hist && !hist.configured;
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3">
      <div className="flex items-center justify-between gap-2">
        <label className="label" htmlFor={`chat-${id}`}>Chat con {a.name}</label>
        {hist?.configured && !!hist.messages.length && (
          <button className="text-xs text-mut underline hover:text-down" onClick={clear} onBlur={() => setConfirmClear(false)}>
            {confirmClear ? "¿Seguro? Pulsa otra vez para borrar" : "Borrar conversación"}
          </button>
        )}
      </div>

      {off ? (
        <p className="rounded-lg border border-line p-3 text-sm text-mut">
          El chat no está conectado: falta la API Key de la IA. Añádela en <a href="/settings" className="text-neon underline">Settings → IA privada</a>.
          {id === "bark" && " Mientras tanto, el botón de análisis de arriba funciona con el motor de reglas."}
        </p>
      ) : (
        <>
          <div ref={box} className="flex max-h-[420px] min-h-[120px] flex-col gap-2 overflow-y-auto rounded-lg border border-line bg-black/20 p-2"
            aria-live="polite">
            {!hist && !err && <p className="text-sm text-mut">Cargando conversación…</p>}
            {hist && !hist.messages.length && (
              <p className="text-sm text-mut">Pregúntale lo que quieras. Responde solo con los datos reales del momento y no puede abrir ni cerrar operaciones.</p>
            )}
            {hist?.messages.map((m) => (
              <div key={m.id} className={`max-w-[88%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm ${m.role === "user"
                ? "self-end bg-neon/15 text-txt" : "self-start border border-line bg-panel"}`}>
                {m.role === "assistant" && <b className="font-pixel block text-xs text-neon">{a.name}</b>}
                {m.content}
              </div>
            ))}
            {busy && <p className="self-start text-sm text-mut">{a.name} está escribiendo…</p>}
          </div>
          {hist && !hist.messages.length && (
            <div className="flex flex-wrap gap-1.5">
              {SUGGEST[id].map((q) => (
                <button key={q} className="rounded-full border border-line px-2.5 py-1 text-xs hover:border-neon" onClick={() => send(q)} disabled={busy}>{q}</button>
              ))}
            </div>
          )}
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
            <input id={`chat-${id}`} className="field" value={draft} maxLength={2000} onChange={(e) => setDraft(e.target.value)}
              placeholder={`Escribe a ${a.name}…`} disabled={busy || !hist} autoComplete="off" />
            <button className="btn btn-neon" disabled={busy || !draft.trim() || !hist}>Enviar</button>
          </form>
          <p className="text-xs text-mut">
            IA ({hist?.model ?? "Claude"}) con los datos reales de este momento. Solo recuerda esta conversación; no aprende sola.
            No es asesoramiento financiero.
          </p>
        </>
      )}
      {err && <p className="text-sm text-down" role="alert">{err}</p>}
    </div>
  );
}
