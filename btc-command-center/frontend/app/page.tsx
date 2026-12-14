"use client";
import Link from "next/link";
import { useState } from "react";
import { HQOffice, Roster } from "@/components/hq/HQOffice";
import { AgentPanel } from "@/components/hq/AgentPanel";
import { ApprovalCard, Demo, Empty } from "@/components/hq/ui";
import { ago, useHQ } from "@/lib/hq";

export default function Overview() {
  const { data, error, agent } = useHQ();
  const [sel, setSel] = useState<string | null>(null);
  const agents = data?.agents ?? [];
  const on = agents.filter((a) => a.enabled);
  const busy = on.filter((a) => a.status === "Working" || a.status === "Thinking").length;
  const tc = data?.task_counts ?? {};
  const open = (tc.pending ?? 0) + (tc.running ?? 0) + (tc.waiting_approval ?? 0);
  const kpis = [
    { label: "Agentes activos", value: data ? `${busy}/${on.length}` : "—", sub: "trabajando o pensando", href: "/agents" },
    { label: "Aprobaciones", value: data?.approvals.length ?? "—", sub: "esperan tu decisión", href: "/approvals", hot: !!data?.approvals.length },
    { label: "Tareas abiertas", value: data ? open : "—", sub: `${tc.completed ?? 0} completadas`, href: "/tasks" },
    { label: "Conocimiento", value: data?.knowledge_docs ?? "—", sub: "documentos", href: "/knowledge" },
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Overview</h1>
          <p className="text-sm text-mut">Tu oficina de agentes, en tiempo real.</p>
        </div>
        {data && (
          <Link href="/settings" className={`rounded-full border px-3 py-1 text-xs ${data.ai.configured ? "border-up/30 text-up" : "border-white/10 text-mut hover:text-ink"}`}>
            {data.ai.configured ? `● IA conectada · ${data.ai.model}` : "○ IA no conectada: añade tu API Key en Settings"}
          </Link>
        )}
      </div>
      {error && <p className="rounded-lg border border-down/40 bg-down/10 p-3 text-sm text-down">{error}</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <Link key={k.label} href={k.href} className={`hq-card p-3.5 ${k.hot ? "!border-pink/40" : ""}`}>
            <div className="text-xs text-mut">{k.label}</div>
            <div className={`num mt-1 text-2xl font-semibold ${k.hot ? "text-pink" : ""}`}>{k.value}</div>
            <div className="text-[11px] text-mut">{k.sub}</div>
          </Link>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-3">
          <HQOffice selected={sel} onSelect={setSel} />
          <Roster selected={sel} onSelect={setSel} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {sel ? <AgentPanel id={sel} onClose={() => setSel(null)} /> : (
            <>
              <section>
                <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-semibold">Aprobaciones pendientes</h2><Link href="/approvals" className="text-xs text-mut hover:text-ink">Ver todas →</Link></div>
                <div className="flex flex-col gap-2">
                  {data?.approvals.length ? data.approvals.slice(0, 3).map((ap) => <ApprovalCard key={ap.id} ap={ap} compact />)
                    : <Empty>Nada pendiente. Ningún agente puede ejecutar una acción sensible sin tu aprobación.</Empty>}
                </div>
              </section>
              <section className="hq-card p-3.5">
                <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-semibold">Actividad reciente</h2><Link href="/activity" className="text-xs text-mut hover:text-ink">Todo →</Link></div>
                <ul className="space-y-2">
                  {data?.activity.length ? data.activity.slice(0, 9).map((a) => {
                    const ag = agent(a.agent_id);
                    return (
                      <li key={a.id} className="flex gap-2 text-xs">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: ag?.color ?? "#8a90ad" }} />
                        <span className="min-w-0 flex-1 text-ink/85">{a.message}{a.demo && <> <Demo /></>}</span>
                        <span className="shrink-0 text-mut">{ago(a.ts)}</span>
                      </li>
                    );
                  }) : <li className="text-xs text-mut">Sin actividad todavía.</li>}
                </ul>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
