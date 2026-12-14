"use client";
import { useState } from "react";
import { AGENTS, STATE_COLOR, type AgentId, type AgentState } from "@/lib/agents";
import type { Signal } from "@/lib/types";
import { SignalCard } from "./SignalCard";

export function AgentPanel({ id, state, reason, signal, loading, error, onAsk, onClose }: {
  id: AgentId; state: AgentState; reason: string; signal: Signal | null; loading: boolean; error: string | null;
  onAsk: () => void; onClose: () => void;
}) {
  const a = AGENTS.find((x) => x.id === id)!;
  const [draft, setDraft] = useState("");
  return (
    <div className="panel flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-pixel text-2xl">{a.name}{a.id === "bark" ? " 🐕" : ""}</div>
          <div className="text-sm text-mut">{a.role}</div>
        </div>
        <button className="btn" onClick={onClose} aria-label="Cerrar panel">✕</button>
      </div>
      <div className="flex items-center gap-2 text-sm">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATE_COLOR[state] }} />
        <b className="capitalize">{state}</b><span className="text-mut">— {reason}</span>
      </div>
      <p className="text-sm italic text-mut">{a.personality}</p>
      <ul className="space-y-1 text-sm">
        {a.does.map((d, i) => (
          <li key={i} className="flex gap-2">
            <span className={d.live ? "text-up" : "text-mut"}>{d.live ? "●" : "○"}</span>
            <span>{d.text}{!d.live && <span className="text-mut"> — no conectado: {d.phase}</span>}</span>
          </li>
        ))}
      </ul>

      {a.id === "bark" && (
        <div className="flex flex-col gap-3">
          <button className="btn btn-neon" onClick={onAsk} disabled={loading}>
            {loading ? "BARK está analizando…" : "¿Qué hacemos ahora con BTC, LONG o SHORT?"}
          </button>
          {error && <p className="text-sm text-down">{error}</p>}
          {signal && <SignalCard s={signal} />}
        </div>
      )}

      <div className="border-t border-line pt-3">
        <label className="label" htmlFor={`chat-${a.id}`}>Chat con {a.name}</label>
        <div className="mt-1 flex gap-2">
          <input id={`chat-${a.id}`} className="field" value={draft} onChange={(e) => setDraft(e.target.value)}
            placeholder="Disponible en la fase 3" disabled />
          <button className="btn" disabled>Enviar</button>
        </div>
        <p className="mt-1 text-xs text-mut">
          El chat necesita el modelo de lenguaje (fase 3, variable ANTHROPIC_API_KEY en el backend). Hasta entonces
          {a.id === "bark" ? " BARK responde con el botón de análisis, que usa solo el motor de reglas." : " este agente solo muestra sus datos en la oficina."}
        </p>
      </div>
    </div>
  );
}
