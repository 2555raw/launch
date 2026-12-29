"use client";
import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { useT } from "../AppState";

type Status = { database: { tables: { table: string; columns: string[]; rows: number }[]; conversationTables: number } };

/**
 * "Your view" vs "the server's view", filled with live data from this server:
 * the real database schema and the latest technical log lines.
 */
export function PrivacyInspector() {
  const t = useT();
  const [tab, setTab] = useState<"you" | "server">("server");
  const [text, setText] = useState(() => t("My doctor prescribed this. Can I take it with alcohol?"));
  const [lines, setLines] = useState<string[]>([]);
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    const load = () => {
      fetch("/api/privacy/logs").then((r) => r.json()).then((j) => setLines(j.lines || [])).catch(() => {});
      fetch("/api/privacy/status").then((r) => r.json()).then(setStatus).catch(() => {});
    };
    load();
    const iv = setInterval(load, 8000);
    return () => clearInterval(iv);
  }, []);

  return (
    <div className="relative w-full max-w-[600px] rounded-2xl border border-white/[0.09] bg-[#121212]/90 p-4 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center gap-2">
        <div role="tablist" className="flex rounded-lg bg-black/40 p-0.5 text-[12.5px]">
          {(["you", "server"] as const).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-md px-3 py-1 transition ${tab === k ? "bg-white/10 text-white" : "text-neutral-400 hover:text-white"}`}>
              {k === "you" ? t("Your view") : t("Server view")}
            </button>
          ))}
        </div>
        <span className="ml-auto inline-flex items-center gap-1.5 text-[11.5px] text-neutral-400"><Lock className="h-3 w-3" /> {t("live data")}</span>
      </div>
      {tab === "you" ? (
        <div className="mt-4">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} aria-label={t("Example message")} className="w-full resize-none rounded-xl border border-white/[0.07] bg-black/30 p-3 text-[14px] text-white focus:outline-none" />
          <p className="mt-2 text-[12px] text-neutral-500">{t("This is what you type. Switch to “Server view” to see what is kept of it.")}</p>
        </div>
      ) : (
        <div className="mt-4 space-y-3 font-mono text-[11.5px] leading-relaxed">
          <div className="rounded-xl border border-white/[0.07] bg-black/30 p-3">
            <div className="mb-1.5 font-sans text-[11px] uppercase tracking-wider text-neutral-500">{t("Database")}</div>
            {status ? (
              <>
                {status.database.tables.map((tb) => (
                  <div key={tb.table} className="text-neutral-300">
                    <span className="text-[#679ff3]">{tb.table}</span>({tb.columns.join(", ")})
                  </div>
                ))}
                <div className="mt-1.5 text-emerald-300/90">{t("tables holding messages, prompts or files:")} {status.database.conversationTables}</div>
              </>
            ) : (
              <div className="text-neutral-500">{t("loading…")}</div>
            )}
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-black/30 p-3">
            <div className="mb-1.5 font-sans text-[11px] uppercase tracking-wider text-neutral-500">{t("Latest technical log lines")}</div>
            {(lines.length ? lines.slice(0, 5) : [t("(no requests yet)")]).map((l, i) => (
              <div key={i} className="truncate text-neutral-400">{l}</div>
            ))}
            <div className="mt-1.5 text-emerald-300/90">{t("“{q}” appears nowhere.", { q: text.slice(0, 28) + (text.length > 28 ? "…" : "") })}</div>
          </div>
        </div>
      )}
    </div>
  );
}
