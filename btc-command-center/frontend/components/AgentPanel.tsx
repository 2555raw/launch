"use client";
import { AGENTS, STATE_COLOR, type AgentId, type AgentState } from "@/lib/agents";
import type { Signal } from "@/lib/types";
import { SignalCard } from "./SignalCard";
import { AgentChat } from "./AgentChat";

export function AgentPanel({ id, state, reason, signal, loading, error, onAsk, onClose }: {
  id: AgentId; state: AgentState; reason: string; signal: Signal | null; loading: boolean; error: string | null;
  onAsk: () => void; onClose: () => void;
}) {
  const a = AGENTS.find((x) => x.id === id)!;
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

      <AgentChat id={a.id} />
    </div>
  );
}
