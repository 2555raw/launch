"use client";
import { useState } from "react";
import { RISK, ago, useHQ, useHQFetch, type Approval } from "@/lib/hq";
import { AgentName, ApprovalCard, Demo, Empty, PageHead } from "@/components/hq/ui";

const DECIDED: Record<string, { label: string; cls: string }> = {
  approved: { label: "Aprobada", cls: "text-up" }, rejected: { label: "Rechazada", cls: "text-down" }, failed: { label: "Aprobada · falló al ejecutar", cls: "text-amber" },
};

export default function ApprovalsPage() {
  const { data, agent } = useHQ();
  const [show, setShow] = useState("");
  const { data: all } = useHQFetch<Approval[]>(`/hq/approvals?limit=200${show ? `&status=${show}` : ""}`);
  const decided = (all ?? []).filter((a) => a.status !== "pending");
  return (
    <div>
      <PageHead title="Approvals" sub="Ningún agente ejecuta una acción que requiera tu autorización sin que la apruebes aquí o en su burbuja." />
      <section className="mb-6">
        <h2 className="mb-2 text-sm font-semibold">Pendientes <span className="text-pink">{data?.approvals.length ?? 0}</span></h2>
        {data?.approvals.length ? (
          <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{data.approvals.map((ap) => <div key={ap.id} className="hq-pop"><ApprovalCard ap={ap} /></div>)}</div>
        ) : <Empty>No hay nada esperando tu decisión.</Empty>}
      </section>
      <section>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Historial de decisiones</h2>
          <select className="field !min-h-8 !w-auto text-xs" value={show} onChange={(e) => setShow(e.target.value)} aria-label="Filtrar">
            <option value="">Todas</option><option value="approved">Aprobadas</option><option value="rejected">Rechazadas</option><option value="failed">Fallidas</option>
          </select>
        </div>
        {decided.length ? (
          <div className="hq-card divide-y divide-white/[.05]">
            {decided.map((a) => (
              <details key={a.id} className="p-3">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 text-sm">
                  <AgentName a={agent(a.agent_id)} sub={false} />
                  <span className="min-w-0 flex-1 truncate">{a.summary}</span>
                  {a.demo && <Demo />}
                  <span className={`rounded px-1.5 py-0.5 text-[10px] ${RISK[a.risk]?.cls}`}>{RISK[a.risk]?.label}</span>
                  <span className={`text-xs font-medium ${DECIDED[a.status]?.cls}`}>{DECIDED[a.status]?.label ?? a.status}</span>
                  <span className="text-xs text-mut">{a.decided_at ? ago(a.decided_at) : ""}</span>
                </summary>
                <div className="mt-2 grid gap-1 text-xs text-mut">
                  {a.reason && <p><b className="text-ink/80">Por qué:</b> {a.reason}</p>}
                  {a.decision_note && <p><b className="text-ink/80">Tu nota:</b> {a.decision_note}</p>}
                  {a.result && <pre className="hq-scroll overflow-x-auto rounded-lg bg-black/30 p-2 font-mono text-[11px]">{JSON.stringify(a.result, null, 2)}</pre>}
                </div>
              </details>
            ))}
          </div>
        ) : <Empty>Aún no has decidido ninguna solicitud.</Empty>}
      </section>
    </div>
  );
}
