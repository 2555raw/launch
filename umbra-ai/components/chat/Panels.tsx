"use client";
import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, FileText, Image as ImageIcon, Loader2, RefreshCw, Search, Trash2, X } from "lucide-react";
import { BrandIcon, brandForModel, brandForProvider } from "../BrandIcon";
import type { Attachment, Conversation, ModelInfo, Settings } from "./types";

export function PanelShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="absolute inset-0 z-20 flex justify-center overflow-y-auto bg-[rgb(var(--panel))]/95 backdrop-blur-sm animate-fadeUp" role="dialog" aria-label={title}>
      <div className="w-full max-w-[720px] px-5 py-8 sm:px-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-[22px] font-semibold tracking-[-0.02em]">{title}</h2>
          <button onClick={onClose} aria-label="Cerrar" className="rounded-lg p-2 text-muted hover:bg-raised hover:text-fg"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function SearchPanel({ conversations, onOpen, onClose }: { conversations: Conversation[]; onOpen: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const ql = q.trim().toLowerCase();
  const hits = conversations
    .map((c) => {
      if (!ql) return { c, snippet: c.messages[0]?.content.slice(0, 120) || "" };
      const inTitle = c.title.toLowerCase().includes(ql);
      const m = c.messages.find((x) => x.content.toLowerCase().includes(ql));
      if (!inTitle && !m) return null;
      const s = m ? m.content : c.title;
      const i = Math.max(0, s.toLowerCase().indexOf(ql) - 40);
      return { c, snippet: (i ? "…" : "") + s.slice(i, i + 140) };
    })
    .filter(Boolean) as { c: Conversation; snippet: string }[];
  return (
    <PanelShell title="Buscar" onClose={onClose}>
      <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3">
        <Search className="h-4 w-4 text-muted" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en los chats de esta pestaña" className="h-11 flex-1 bg-transparent text-[15px] focus:outline-none" />
      </div>
      <p className="mt-2 text-[12.5px] text-faint">La búsqueda se hace en tu navegador, solo sobre los chats abiertos en esta pestaña.</p>
      <ul className="mt-5 space-y-1">
        {hits.map(({ c, snippet }) => (
          <li key={c.id}>
            <button onClick={() => onOpen(c.id)} className="w-full rounded-xl px-3 py-2.5 text-left hover:bg-raised">
              <div className="truncate text-[14px] font-medium">{c.title}</div>
              <div className="truncate text-[12.5px] text-muted">{snippet}</div>
            </button>
          </li>
        ))}
        {!hits.length && <li className="px-3 py-6 text-center text-[13.5px] text-muted">{conversations.length ? "Sin resultados." : "Todavía no hay chats en esta pestaña."}</li>}
      </ul>
    </PanelShell>
  );
}

export function LibraryPanel({ files, onRemove, onClose }: { files: Attachment[]; onRemove: (id: string) => void; onClose: () => void }) {
  return (
    <PanelShell title="Biblioteca" onClose={onClose}>
      <p className="text-[13.5px] text-muted">Archivos que has adjuntado en esta pestaña. Solo están en la memoria del navegador; el servidor no conserva ninguno.</p>
      <ul className="mt-5 divide-y divide-line rounded-xl border border-line">
        {files.map((f) => (
          <li key={f.id} className="flex items-center gap-3 px-4 py-3">
            {f.kind === "image" ? <ImageIcon className="h-4 w-4 text-sky" /> : <FileText className="h-4 w-4 text-ember" />}
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px]">{f.name}</div>
              <div className="text-[12px] text-faint">{fmtSize(f.size)}{f.pages ? ` · ${f.pages} páginas` : ""} · {f.kind === "pdf" ? "texto extraído" : f.kind}</div>
            </div>
            <button onClick={() => onRemove(f.id)} aria-label={`Eliminar ${f.name}`} className="rounded-lg p-2 text-muted hover:bg-raised hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
        {!files.length && <li className="px-4 py-8 text-center text-[13.5px] text-muted">No hay archivos. Usa «+» en el compositor o arrastra archivos al chat.</li>}
      </ul>
    </PanelShell>
  );
}

export function ModelsPanel({ models, settings, setSettings, defaults, onRefresh, refreshing, onClose }: {
  models: ModelInfo[]; settings: Settings; setSettings: (s: Partial<Settings>) => void; defaults: { maxMaxTokens: number; temperature: number; maxTokens: number };
  onRefresh: () => void; refreshing: boolean; onClose: () => void;
}) {
  return (
    <PanelShell title="Modelos" onClose={onClose}>
      <div className="flex items-center justify-between">
        <p className="text-[13.5px] text-muted">Modelos que este servidor tiene disponibles ahora.</p>
        <button onClick={onRefresh} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] text-muted hover:bg-raised hover:text-fg">
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} /> Actualizar
        </button>
      </div>
      <ul className="mt-4 space-y-1.5">
        <ModelRow selected={settings.model === "auto"} onClick={() => setSettings({ model: "auto" })} title="Auto" desc="Elige el mejor disponible, local primero" />
        {models.map((m) => (
          <ModelRow
            key={m.id}
            selected={settings.model === m.id}
            disabled={settings.privateOnly && !m.local}
            onClick={() => setSettings({ model: m.id })}
            icon={<BrandIcon brand={brandForModel(m.provider, m.model)} className="h-4 w-4" color />}
            title={m.label}
            desc={`${m.provider} · ${m.local ? "local: no sale de tu infraestructura" : "externo: se envía a un tercero"}${m.vision ? " · admite imágenes" : ""}`}
          />
        ))}
      </ul>
      {!models.length && (
        <div className="mt-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-4 text-[13px] text-amber-200/90">
          No hay ningún modelo configurado. Define <code>EMBEDDED_MODEL_PATH</code>, arranca Ollama, o configura una API en el archivo <code>.env</code> (ver /docs).
        </div>
      )}

      <h3 className="mt-8 text-[15px] font-semibold">Parámetros</h3>
      <div className="mt-3 space-y-5 rounded-xl border border-line p-4">
        <label className="block">
          <div className="flex justify-between text-[13.5px]"><span>Temperatura</span><span className="font-mono text-muted">{settings.temperature.toFixed(2)}</span></div>
          <input type="range" min={0} max={2} step={0.05} value={settings.temperature} onChange={(e) => setSettings({ temperature: Number(e.target.value) })} className="mt-2 w-full accent-[#f0876a]" />
          <p className="mt-1 text-[12px] text-faint">Más baja = más precisa y repetible. Más alta = más creativa. (Los modelos Claude actuales ignoran este ajuste.)</p>
        </label>
        <label className="block">
          <div className="flex justify-between text-[13.5px]"><span>Tokens máximos de respuesta</span><span className="font-mono text-muted">{settings.maxTokens}</span></div>
          <input type="range" min={64} max={defaults.maxMaxTokens} step={64} value={settings.maxTokens} onChange={(e) => setSettings({ maxTokens: Number(e.target.value) })} className="mt-2 w-full accent-[#f0876a]" />
        </label>
        <button onClick={() => setSettings({ temperature: defaults.temperature, maxTokens: defaults.maxTokens })} className="text-[12.5px] text-muted underline underline-offset-2 hover:text-fg">Restablecer valores del servidor</button>
      </div>
      <p className="mt-3 text-[12px] text-faint">Estos ajustes solo viven en esta pestaña y se envían con cada mensaje.</p>
    </PanelShell>
  );
}

function ModelRow({ selected, disabled, onClick, icon, title, desc }: { selected: boolean; disabled?: boolean; onClick: () => void; icon?: React.ReactNode; title: string; desc: string }) {
  return (
    <li>
      <button disabled={disabled} onClick={onClick} className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-45 ${selected ? "border-fg/40 bg-raised" : "border-line hover:bg-raised"}`}>
        <span className="grid h-5 w-5 place-items-center text-muted">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px]">{title}</span>
          <span className="block truncate text-[12px] text-faint">{desc}{disabled ? " · desactiva Privado" : ""}</span>
        </span>
        {selected && <CheckCircle2 className="h-4 w-4" />}
      </button>
    </li>
  );
}

type PrivacyStatus = {
  memory: boolean; persistentHistory: boolean; autosave: boolean; analytics: boolean; browserStorage: boolean; tempFiles: string;
  database: { tables: { table: string; columns: string[]; rows: number }[]; conversationTables: number };
  logs: { fields: string[]; content: boolean; ip: boolean };
  session: { method: string; expiresAt: number; ttlHours: number; runningGenerations: number } | null;
  providers: { id: string; label: string; configured: boolean; local: boolean | null; policy: { processor: string; location: string; sent: string; retention: string; policyUrl?: string } | null }[];
};

export function PrivacyPanel({ onClose, onWipe, wiping, wipeResult, browserCheck }: {
  onClose: () => void; onWipe: () => void; wiping: boolean; wipeResult: string | null; browserCheck: { local: number; session: number; cookiesVisible: number };
}) {
  const [s, setS] = useState<PrivacyStatus | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  useEffect(() => {
    fetch("/api/privacy/status").then((r) => r.json()).then(setS).catch(() => {});
    fetch("/api/privacy/logs").then((r) => r.json()).then((j) => setLogs(j.lines || [])).catch(() => {});
  }, []);
  const rows: [string, string, boolean][] = s
    ? [
        ["Memoria permanente", "desactivada", !s.memory],
        ["Historial persistente", "desactivado", !s.persistentHistory],
        ["Guardado automático", "desactivado", !s.autosave],
        ["Analítica de conversaciones", "desactivada", !s.analytics],
        ["Archivos temporales", "solo en memoria durante su uso", s.tempFiles === "in-memory-only"],
        ["Tablas con mensajes en la base de datos", String(s.database.conversationTables), s.database.conversationTables === 0],
        ["Almacenamiento del navegador (local/session)", `${browserCheck.local + browserCheck.session} claves`, browserCheck.local + browserCheck.session === 0],
        ["Cookies legibles por JavaScript", String(browserCheck.cookiesVisible), browserCheck.cookiesVisible === 0],
      ]
    : [];
  return (
    <PanelShell title="Privacidad" onClose={onClose}>
      {!s && <div className="flex items-center gap-2 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Comprobando el servidor…</div>}
      {s && (
        <>
          <p className="text-[13.5px] text-muted">Estado real, leído ahora mismo de este servidor y de tu navegador.</p>
          <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
            {rows.map(([k, v, ok]) => (
              <li key={k} className="flex items-center justify-between gap-3 px-4 py-3 text-[14px]">
                <span>{k}</span>
                <span className={`inline-flex shrink-0 items-center gap-1.5 text-[13px] ${ok ? "text-emerald-400" : "text-amber-400"}`}>
                  {ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />} {v}
                </span>
              </li>
            ))}
          </ul>

          <h3 className="mt-8 text-[15px] font-semibold">Proveedores de IA</h3>
          <div className="mt-3 space-y-2">
            {s.providers.map((p) => (
              <div key={p.id} className="rounded-xl border border-line p-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-[14px] font-medium"><BrandIcon brand={brandForProvider(p.id, p.label)} className="h-4 w-4" color />{p.label}</span>
                  <span className={`rounded-md px-2 py-0.5 text-[11.5px] ${!p.configured ? "bg-raised text-faint" : p.local ? "bg-emerald-400/10 text-emerald-400" : "bg-amber-400/10 text-amber-400"}`}>
                    {!p.configured ? "no configurado" : p.local ? "local" : "externo"}
                  </span>
                </div>
                {p.policy && (
                  <dl className="mt-2 grid gap-1 text-[12.5px] text-muted sm:grid-cols-[110px_1fr]">
                    <dt className="text-faint">Procesa</dt><dd>{p.policy.processor}</dd>
                    <dt className="text-faint">Dónde</dt><dd>{p.policy.location}</dd>
                    <dt className="text-faint">Qué recibe</dt><dd>{p.policy.sent}</dd>
                    <dt className="text-faint">Retención</dt><dd>{p.policy.retention}{p.policy.policyUrl && <> <a className="underline" href={p.policy.policyUrl} target="_blank" rel="noopener noreferrer">Política</a></>}</dd>
                  </dl>
                )}
              </div>
            ))}
          </div>

          <h3 className="mt-8 text-[15px] font-semibold">Qué guarda la base de datos</h3>
          <div className="mt-3 rounded-xl border border-line p-4 font-mono text-[12px] text-muted">
            {s.database.tables.map((t) => (
              <div key={t.table}><span className="text-ember">{t.table}</span>({t.columns.join(", ")}) <span className="text-faint">· {t.rows} filas</span></div>
            ))}
          </div>

          <h3 className="mt-8 text-[15px] font-semibold">Últimas líneas del log técnico</h3>
          <div className="mt-3 max-h-48 overflow-auto rounded-xl border border-line p-4 font-mono text-[11.5px] leading-relaxed text-muted">
            {logs.length ? logs.map((l, i) => <div key={i} className="whitespace-nowrap">{l}</div>) : "Sin entradas."}
          </div>
          <p className="mt-2 text-[12px] text-faint">Campos posibles: {s.logs.fields.join(", ")}. Nunca texto, nombres de archivo, IP ni usuario. El hosting puede guardar los logs de stdout y sus propios registros de acceso.</p>

          {s.session && (
            <p className="mt-6 text-[13px] text-muted">
              Sesión actual: {s.session.method} · caduca el {new Date(s.session.expiresAt).toLocaleString()} · respuestas en curso: {s.session.runningGenerations}
            </p>
          )}
        </>
      )}

      <div className="mt-8 rounded-2xl border border-red-500/25 bg-red-500/[0.05] p-5">
        <div className="text-[14px] font-semibold">Borrar toda la sesión</div>
        <p className="mt-1 text-[13px] text-muted">Detiene las respuestas en curso, borra todos los chats y archivos de esta pestaña, elimina tu sesión del servidor, borra la cookie y pide al navegador que limpie caché y almacenamiento de este sitio.</p>
        <button onClick={onWipe} disabled={wiping} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#e5484d] py-3 text-[14px] font-semibold tracking-wide text-white transition hover:bg-[#d13d42] disabled:opacity-60">
          {wiping ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} BORRAR TODA LA SESIÓN
        </button>
        {wipeResult && <p role="status" className="mt-3 text-[13px] text-emerald-400">{wipeResult}</p>}
      </div>
    </PanelShell>
  );
}

function fmtSize(n: number) {
  return n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
}
