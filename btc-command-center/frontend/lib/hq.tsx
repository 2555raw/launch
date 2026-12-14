"use client";
// Estado del AI Headquarters: una sola fuente para la oficina, el menú, las burbujas y las páginas.
// Se recarga cada pocos segundos y, además, al instante cuando el backend avisa por WebSocket.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { AgentLook } from "@/components/office/sprites";
import { ApiError, api, post } from "./api";

export type HQState = "Working" | "Thinking" | "Idle" | "Waiting for Approval" | "Completed";
export const STATES: HQState[] = ["Working", "Thinking", "Idle", "Waiting for Approval", "Completed"];

export const STATE_STYLE: Record<HQState, { color: string; label: string; dot: string }> = {
  Working: { color: "#5ef2c6", label: "Working", dot: "bg-neon" },
  Thinking: { color: "#a78bfa", label: "Thinking", dot: "bg-[#a78bfa]" },
  Idle: { color: "#6b7194", label: "Idle", dot: "bg-[#6b7194]" },
  "Waiting for Approval": { color: "#ff5fa2", label: "Waiting for Approval", dot: "bg-pink" },
  Completed: { color: "#3ddc97", label: "Completed", dot: "bg-up" },
};

export type Task = {
  id: number; agent_id: string; title: string; description: string; status: string; priority: number;
  created_by: string; parent_id: number | null; result: string | null; error: string | null; steps: number;
  demo: boolean; created_at: number; started_at: number | null; finished_at: number | null;
};
export type Step = { kind: "text" | "tool" | "result"; text?: string; name?: string; label?: string; input?: unknown; error?: boolean };
export type Agent = {
  id: string; name: string; specialty: string; function: string; color: string; look: AgentLook; desk: number;
  enabled: boolean; status: HQState; status_detail: string; status_demo: boolean; current_task_id: number | null;
  tools: string[]; updated_at: number; current_task?: Task | null;
  instructions?: string; personality?: string; memory?: { ts: number; text: string; source: string }[];
};
export type Approval = {
  id: number; agent_id: string; task_id: number | null; action: string; params: Record<string, unknown>;
  summary: string; reason: string; risk: "low" | "medium" | "high"; status: string; decision_note: string | null;
  result: Record<string, unknown> | null; demo: boolean; created_at: number; decided_at: number | null;
};
export type Activity = { id: number; agent_id: string | null; kind: string; message: string; data: Record<string, unknown>; demo: boolean; ts: number };
export type Message = { id: number; sender: string; recipient: string; kind: string; content: string; task_id: number | null; read: boolean; demo: boolean; ts: number };
export type HQSnapshot = {
  agents: Agent[]; approvals: Approval[]; task_counts: Record<string, number>; activity: Activity[];
  knowledge_docs: number; ai: { configured: boolean; model: string }; demo: boolean; ts: number;
};

type Ctx = {
  data: HQSnapshot | null;
  error: string | null;
  refresh: () => void;
  version: number;                 // sube con cada evento del backend (para recargar vistas de detalle)
  agent: (id: string | null | undefined) => Agent | undefined;
  decide: (a: Approval, approve: boolean, note?: string) => Promise<string | null>;
};

const C = createContext<Ctx | null>(null);

export function HQProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<HQSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const busy = useRef(false), again = useRef(false);

  const refresh = useCallback(async () => {
    if (busy.current) { again.current = true; return; }
    busy.current = true;
    try {
      setData(await api<HQSnapshot>("/hq/state"));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.errors.join(" ") : String(e));
    } finally {
      busy.current = false;
      if (again.current) { again.current = false; refresh(); }
    }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 4000);
    let pending: ReturnType<typeof setTimeout> | null = null;
    const on = () => {
      setVersion((v) => v + 1);
      if (!pending) pending = setTimeout(() => { pending = null; refresh(); }, 250);
    };
    window.addEventListener("hq", on);
    return () => { clearInterval(t); window.removeEventListener("hq", on); if (pending) clearTimeout(pending); };
  }, [refresh]);

  const agent = useCallback((id: string | null | undefined) => data?.agents.find((a) => a.id === id), [data]);

  const decide = useCallback(async (a: Approval, approve: boolean, note?: string) => {
    try {
      await post(`/hq/approvals/${a.id}/${approve ? "approve" : "reject"}`, note ? { note } : {});
      refresh();
      return null;
    } catch (e) {
      refresh();
      return e instanceof ApiError ? e.errors.join(" ") : String(e);
    }
  }, [refresh]);

  return <C.Provider value={{ data, error, refresh, version, agent, decide }}>{children}</C.Provider>;
}

export function useHQ() {
  const v = useContext(C);
  if (!v) throw new Error("useHQ fuera de HQProvider");
  return v;
}

/** Carga un endpoint del HQ y lo recarga cuando el backend avisa de cambios. */
export function useHQFetch<T>(path: string | null) {
  const { version } = useHQ();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!path) return;
    try { setData(await api<T>(path)); setError(null); }
    catch (e) { setError(e instanceof ApiError ? e.errors.join(" ") : String(e)); }
  }, [path]);
  useEffect(() => { load(); }, [load, version]);
  return { data, error, reload: load, setData };
}

export const ago = (ts: number) => {
  const s = Math.max(0, Date.now() / 1000 - ts);
  if (s < 60) return "ahora";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return new Date(ts * 1000).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
};

export const TASK_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "En cola", cls: "text-mut border-line" },
  running: { label: "En curso", cls: "text-neon border-neon/40" },
  waiting_approval: { label: "Espera aprobación", cls: "text-pink border-pink/40" },
  completed: { label: "Completada", cls: "text-up border-up/40" },
  failed: { label: "Fallida", cls: "text-down border-down/40" },
  cancelled: { label: "Cancelada", cls: "text-mut border-line" },
};

export const RISK: Record<string, { label: string; cls: string }> = {
  low: { label: "riesgo bajo", cls: "bg-up/10 text-up" },
  medium: { label: "riesgo medio", cls: "bg-amber/10 text-amber" },
  high: { label: "riesgo alto", cls: "bg-down/15 text-down" },
};
