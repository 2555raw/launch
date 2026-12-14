"use client";
import { useState } from "react";
import { HQOffice, Roster } from "@/components/hq/HQOffice";
import { AgentPanel } from "@/components/hq/AgentPanel";
import { STATES, STATE_STYLE, useHQ } from "@/lib/hq";

export default function OfficePage() {
  const { data } = useHQ();
  const [sel, setSel] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Office</h1>
          <p className="text-sm text-mut">Haz clic en un agente o en su despacho para ver qué hace.</p>
        </div>
        <div className="flex flex-wrap gap-3 text-[11px] text-mut">
          {STATES.map((s) => (
            <span key={s} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: STATE_STYLE[s].color }} />{s}
              <b className="num text-ink">{data?.agents.filter((a) => a.enabled && a.status === s).length ?? 0}</b></span>
          ))}
        </div>
      </div>
      <div className={`grid gap-4 ${sel ? "2xl:grid-cols-[minmax(0,1fr)_400px]" : ""}`}>
        <HQOffice selected={sel} onSelect={setSel} />
        {sel && (
          <div className="fixed top-16 right-3 z-[45] w-[min(420px,calc(100vw-24px))] 2xl:sticky 2xl:top-20 2xl:right-auto 2xl:z-auto 2xl:w-auto 2xl:self-start">
            <AgentPanel id={sel} onClose={() => setSel(null)} />
          </div>
        )}
      </div>
      <Roster selected={sel} onSelect={setSel} />
    </div>
  );
}
