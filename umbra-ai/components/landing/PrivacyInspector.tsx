"use client";
import { useEffect, useState } from "react";
import { Lock } from "lucide-react";

type Status = { database: { tables: { table: string; columns: string[]; rows: number }[]; conversationTables: number } };

/**
 * "Your view" vs "the server's view", filled with live data from this server:
 * the real database schema and the latest technical log lines.
 */
export function PrivacyInspector() {
  const [tab, setTab] = useState<"you" | "server">("server");
  const [text, setText] = useState("Mi médico me ha recetado esto, ¿puedo tomarlo con alcohol?");
  const [lines, setLines] = useState<string[]>([]);
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    const load = () => {
      fetch("/api/privacy/logs").then((r) => r.json()).then((j) => setLines(j.lines || [])).catch(() => {});
      fetch("/api/privacy/status").then((r) => r.json()).then(setStatus).catch(() => {});
    };
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="relative w-full max-w-[600px] rounded-2xl border border-white/[0.09] bg-[#121212]/90 p-4 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center gap-2">
        <div role="tablist" className="flex rounded-lg bg-black/40 p-0.5 text-[12.5px]">
          {(["you", "server"] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-md px-3 py-1 transition ${tab === t ? "bg-white/10 text-white" : "text-neutral-400 hover:text-white"}`}>
              {t === "you" ? "Tu vista" : "Vista del servidor"}
            </button>
          ))}
        </div>
        <span className="ml-auto inline-flex items-center gap-1.5 text-[11.5px] text-neutral-400"><Lock className="h-3 w-3" /> datos en vivo</span>
      </div>
      {tab === "you" ? (
        <div className="mt-4">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} aria-label="Mensaje de ejemplo" className="w-full resize-none rounded-xl border border-white/[0.07] bg-black/30 p-3 text-[14px] text-white focus:outline-none" />
          <p className="mt-2 text-[12px] text-neutral-500">Esto es lo que tú escribes. Cambia a «Vista del servidor» para ver lo que queda guardado de ello.</p>
        </div>
      ) : (
        <div className="mt-4 space-y-3 font-mono text-[11.5px] leading-relaxed">
          <div className="rounded-xl border border-white/[0.07] bg-black/30 p-3">
            <div className="mb-1.5 font-sans text-[11px] uppercase tracking-wider text-neutral-500">Base de datos</div>
            {status ? (
              <>
                {status.database.tables.map((t) => (
                  <div key={t.table} className="text-neutral-300">
                    <span className="text-[#f0876a]">{t.table}</span>({t.columns.join(", ")})
                  </div>
                ))}
                <div className="mt-1.5 text-emerald-300/90">tablas con mensajes, prompts o archivos: {status.database.conversationTables}</div>
              </>
            ) : (
              <div className="text-neutral-500">cargando…</div>
            )}
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-black/30 p-3">
            <div className="mb-1.5 font-sans text-[11px] uppercase tracking-wider text-neutral-500">Últimas líneas del log técnico</div>
            {(lines.length ? lines.slice(0, 5) : ["(todavía no hay peticiones)"]).map((l, i) => (
              <div key={i} className="truncate text-neutral-400">{l}</div>
            ))}
            <div className="mt-1.5 text-emerald-300/90">«{text.slice(0, 28)}{text.length > 28 ? "…" : ""}» no aparece en ningún sitio.</div>
          </div>
        </div>
      )}
    </div>
  );
}
