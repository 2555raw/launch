"use client";
import { AGENTS } from "@/lib/agents";
import { usePoll } from "@/lib/live";

type Services = Record<string, { status: string; source?: string; reason?: string | null; age_s?: number | null }>;

export default function Agents() {
  const { data, error } = usePoll<Services>("/services", 60_000);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {AGENTS.map((a) => (
          <div key={a.id} className="panel p-4 text-sm">
            <div className="font-pixel text-2xl">{a.name}{a.id === "bark" ? " 🐕" : ""}</div>
            <div className="text-mut">{a.role}</div>
            <p className="mt-2 italic text-mut">{a.personality}</p>
            <ul className="mt-2 space-y-1">
              {a.does.map((d, i) => (
                <li key={i} className="flex gap-2"><span className={d.live ? "text-up" : "text-mut"}>{d.live ? "●" : "○"}</span>
                  <span>{d.text}{!d.live && <span className="text-mut"> — {d.phase}</span>}</span></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="panel overflow-x-auto p-4">
        <h2 className="mb-2 font-pixel text-xl">Servicios</h2>
        {error && <p className="text-sm text-down">{error}</p>}
        <table className="w-full min-w-[600px] text-sm">
          <tbody>{Object.entries(data ?? {}).map(([k, v]) => (
            <tr key={k} className="border-t border-line/60">
              <td className="py-1.5 pr-3">{k}</td>
              <td className={`pr-3 ${v.status === "ok" || v.status === "configurado" ? "text-up" : v.status === "no configurado" ? "text-amber" : "text-down"}`}>{v.status}</td>
              <td className="pr-3 text-mut">{v.source}</td>
              <td className="text-mut">{v.reason}</td>
            </tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
