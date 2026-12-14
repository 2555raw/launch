"use client";
import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { usePoll } from "@/lib/live";
import { useHQ } from "@/lib/hq";
import { TradingSettings } from "@/components/settings/TradingSettings";
import { PageHead } from "@/components/hq/ui";

type AI = { provider: string; configured: boolean; source: "env" | "settings" | null; masked_key: string | null; model: string;
  models: Record<string, string>; last_error: string | null; last_ok: string | null; test?: { ok: boolean; error?: string; name?: string } };
type Services = Record<string, { status: string; source?: string; reason?: string | null }>;
const SECTIONS = [["ia", "IA privada"], ["demo", "Modo demo"], ["conexiones", "Conexiones"], ["trading", "Trading y riesgo"]] as const;

function AISection() {
  const { refresh } = useHQ();
  const [ai, setAi] = useState<AI | null>(null);
  const [key, setKey] = useState("");
  const [model, setModel] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const load = useCallback(async () => { const a = await api<AI>("/hq/settings/ai"); setAi(a); setModel(a.model); }, []);
  useEffect(() => { load().catch((e) => setMsg({ ok: false, text: e instanceof ApiError ? e.errors.join(" ") : String(e) })); }, [load]);
  const run = async (fn: () => Promise<AI | { ok: boolean; error?: string; name?: string }>, okText: (r: never) => string) => {
    setBusy(true); setMsg(null);
    try { const r = await fn(); setMsg({ ok: true, text: okText(r as never) }); await load(); refresh(); }
    catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? e.errors.join(" ") : String(e) }); }
    finally { setBusy(false); setConfirm(false); }
  };
  const save = () => run(async () => {
    const r = await api<AI>("/hq/settings/ai", { method: "PUT", body: JSON.stringify({ ...(key.trim() && { api_key: key.trim() }), model }) });
    setKey("");
    return r;
  }, (r: AI) => (r.test ? (r.test.ok ? `Clave guardada y comprobada: ${r.test.name} disponible.` : `Clave guardada, pero la comprobación falló: ${r.test.error}`) : "Modelo guardado."));
  if (!ai) return <p className="text-sm text-mut">{msg?.text ?? "Cargando…"}</p>;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[.06] bg-white/[.02] p-3">
        <span className={`h-2.5 w-2.5 rounded-full ${ai.configured ? "bg-up" : "bg-mut"}`} />
        <div className="min-w-0 flex-1 text-sm">
          <b>{ai.configured ? "Conectada" : "No conectada"}</b>
          <span className="text-mut"> · Anthropic (Claude){ai.configured && <> · clave <code className="num">{ai.masked_key}</code> {ai.source === "env" ? "(variable de entorno del servidor)" : "(guardada cifrada en el servidor)"}</>}</span>
          {ai.last_error && <p className="text-xs text-down">Último error: {ai.last_error}</p>}
        </div>
        {ai.configured && <button className="btn !min-h-9 text-xs" disabled={busy} onClick={() => run(() => api("/hq/settings/ai/test", { method: "POST" }), (r: { ok: boolean; error?: string; name?: string }) => (r.ok ? `Conexión correcta: ${r.name}.` : `Falló: ${r.error}`))}>Probar conexión</button>}
      </div>
      <label className="flex flex-col gap-1">
        <span className="label">{ai.configured && ai.source === "settings" ? "Sustituir API Key" : "API Key de Anthropic"}</span>
        <input type="password" className="field num" autoComplete="off" spellCheck={false} placeholder="sk-ant-…" value={key} onChange={(e) => setKey(e.target.value)} maxLength={400} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="label">Modelo</span>
        <select className="field" value={model} onChange={(e) => setModel(e.target.value)}>
          {Object.entries(ai.models).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-neon" disabled={busy || (!key.trim() && model === ai.model)} onClick={save}>{key.trim() ? "Guardar y comprobar" : "Guardar modelo"}</button>
        {ai.configured && ai.source === "settings" && (confirm
          ? <><button className="btn btn-danger" disabled={busy} onClick={() => run(() => api("/hq/settings/ai", { method: "DELETE" }), () => "API Key eliminada.")}>Sí, eliminar la clave</button><button className="btn" onClick={() => setConfirm(false)}>Cancelar</button></>
          : <button className="btn" onClick={() => setConfirm(true)}>Eliminar clave</button>)}
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-up" : "text-down"}`}>{msg.text}</p>}
      <ul className="space-y-1.5 rounded-xl border border-white/[.06] p-3 text-xs text-mut">
        <li>🔒 La clave viaja una sola vez al backend y se guarda <b className="text-ink/80">cifrada</b> en su base de datos. La clave de cifrado está en el servidor, no en el navegador.</li>
        <li>🔒 El backend nunca la devuelve: aquí solo ves sus 4 últimos caracteres. El navegador nunca habla con el proveedor de IA directamente.</li>
        <li>⚙️ Alternativa: ponla como <code>ANTHROPIC_API_KEY</code> en el <code>.env</code> del backend (tiene prioridad sobre la guardada aquí).</li>
        <li>💡 La usan el AI Chat, los agentes del HQ y el chat de los agentes de trading. Consume saldo de tu cuenta de Anthropic.</li>
      </ul>
    </div>
  );
}

function DemoSection() {
  const { data, refresh } = useHQ();
  const [err, setErr] = useState<string | null>(null);
  const toggle = async (on: boolean) => {
    try { await api("/hq/settings/demo", { method: "PUT", body: JSON.stringify({ enabled: on }) }); refresh(); }
    catch (e) { setErr(e instanceof ApiError ? e.errors.join(" ") : String(e)); }
  };
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="text-mut">Para ver la oficina en movimiento antes de conectar la IA. Los agentes cambian entre estados de ejemplo y de vez en cuando piden aprobaciones de prueba. Todo va marcado como <b className="text-amber">DEMO</b> y aprobarlo <b className="text-ink">no ejecuta nada</b>. Las tareas reales tienen prioridad sobre la demo.</p>
      <label className="flex w-fit cursor-pointer items-center gap-3">
        <button role="switch" aria-checked={!!data?.demo} onClick={() => toggle(!data?.demo)}
          className={`relative h-6 w-11 rounded-full transition ${data?.demo ? "bg-amber" : "bg-white/15"}`}>
          <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition ${data?.demo ? "translate-x-5" : ""}`} />
        </button>
        <span>{data?.demo ? "Modo demo activado" : "Modo demo desactivado"}</span>
      </label>
      <p className="text-xs text-mut">Al desactivarlo se borran las tareas, aprobaciones y actividad de demo.</p>
      {err && <p className="text-xs text-down">{err}</p>}
    </div>
  );
}

function Connections() {
  const { data, error } = usePoll<Services>("/services", 60_000);
  return (
    <div className="overflow-x-auto">
      {error && <p className="text-sm text-down">{error}</p>}
      <table className="w-full min-w-[560px] text-sm">
        <tbody>{Object.entries(data ?? {}).map(([k, v]) => (
          <tr key={k} className="border-t border-white/[.05]">
            <td className="py-2 pr-3">{k}</td>
            <td className={`pr-3 ${v.status === "ok" || v.status === "configurado" ? "text-up" : v.status === "no configurado" ? "text-amber" : "text-down"}`}>{v.status}</td>
            <td className="pr-3 text-mut">{v.source}</td>
            <td className="text-mut">{v.reason}</td>
          </tr>))}</tbody>
      </table>
      {!data && !error && <p className="text-sm text-mut">Cargando…</p>}
    </div>
  );
}

export default function SettingsPage() {
  const [tab, setTab] = useState<(typeof SECTIONS)[number][0]>("ia");
  useEffect(() => { const h = window.location.hash.slice(1); if (SECTIONS.some(([k]) => k === h)) setTab(h as typeof tab); }, []);
  return (
    <div className="max-w-3xl">
      <PageHead title="Settings" sub="IA privada, conexiones y ajustes de trading." />
      <div className="mb-4 flex gap-0.5 overflow-x-auto rounded-lg border border-white/[.06] p-0.5 text-sm [scrollbar-width:none]">
        {SECTIONS.map(([k, l]) => (
          <button key={k} onClick={() => { setTab(k); history.replaceState(null, "", `#${k}`); }}
            className={`shrink-0 rounded-md px-3 py-1.5 ${tab === k ? "bg-white/10 text-ink" : "text-mut hover:text-ink"}`}>{l}</button>
        ))}
      </div>
      <div className="hq-card hq-pop p-4" key={tab}>
        {tab === "ia" && <AISection />}
        {tab === "demo" && <DemoSection />}
        {tab === "conexiones" && <Connections />}
        {tab === "trading" && <TradingSettings />}
      </div>
    </div>
  );
}
