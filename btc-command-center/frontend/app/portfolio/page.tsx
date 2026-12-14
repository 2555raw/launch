"use client";
import { useState } from "react";
import { AccountStats } from "@/components/AccountStats";
import { ApiError, post, px, sign, usd } from "@/lib/api";
import { usePoll } from "@/lib/live";
import type { Position } from "@/lib/types";

type H = { closed_positions: Position[]; fills: { id: number; kind: string; side: string; qty: number; price: number; fee: number; pnl: number; ts: number }[];
  events: { level: string; message: string; ts: number }[]; stats: { trades: number; wins: number; win_rate: number | null; net_pnl: number } };
const dt = (s: number) => new Date(s * 1000).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" });

export default function Portfolio() {
  const { data: h, error, reload } = usePoll<H>("/paper/history?limit=200", 15_000);
  const [bal, setBal] = useState("10000");
  const [conf, setConf] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const reset = async () => {
    try { await post("/paper/reset", { balance: Number(bal), confirm: conf }); setMsg("Cuenta de práctica reiniciada."); setConf(""); reload(); }
    catch (e) { setMsg(e instanceof ApiError ? e.errors.join(" ") : String(e)); }
  };
  return (
    <div className="flex flex-col gap-4">
      <AccountStats />
      {error && <p className="text-sm text-down">{error}</p>}
      {h && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[["Operaciones cerradas", String(h.stats.trades)], ["Ganadoras", String(h.stats.wins)],
            ["Win rate", h.stats.win_rate == null ? "—" : `${h.stats.win_rate.toFixed(0)} %`],
            ["PnL neto (con comisiones y funding)", `$${usd(h.stats.net_pnl)}`]].map(([k, v]) => (
            <div key={k} className="panel p-3"><div className="label">{k}</div><div className="num text-lg font-semibold">{v}</div></div>
          ))}
        </div>
      )}
      <div className="panel overflow-x-auto p-4">
        <h2 className="mb-2 font-pixel text-xl">Historial de operaciones</h2>
        {!h?.closed_positions.length ? <p className="text-sm text-mut">Aún no hay operaciones cerradas.</p> : (
          <table className="w-full min-w-[820px] text-sm">
            <thead className="text-left text-xs text-mut"><tr>{["#", "Lado", "Tamaño", "Entrada", "Cierre", "Motivo", "Comisiones", "Funding", "PnL neto", "R"].map((x) => <th key={x} className="pr-3 pb-2 font-normal">{x}</th>)}</tr></thead>
            <tbody>{h.closed_positions.map((p) => (
              <tr key={p.id} className="num border-t border-line/60">
                <td className="py-1.5 pr-3">{p.id}</td><td className={`pr-3 ${p.side === "long" ? "text-up" : "text-down"}`}>{p.side}</td>
                <td className="pr-3">{p.initial_qty}</td><td className="pr-3">{px(p.entry_price)}</td>
                <td className="pr-3">{p.closed_at ? dt(p.closed_at) : "—"}</td><td className="pr-3">{p.close_reason}</td>
                <td className="pr-3">{usd(p.fees)}</td><td className="pr-3">{usd(p.funding)}</td>
                <td className={`pr-3 ${sign(p.net_pnl)}`}>{usd(p.net_pnl)}</td><td className="pr-3">{p.r_multiple?.toFixed(2) ?? "—"}</td>
              </tr>))}</tbody>
          </table>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="panel p-4">
          <h2 className="mb-2 font-pixel text-xl">Registro</h2>
          <ul className="max-h-80 space-y-1 overflow-y-auto text-sm">
            {h?.events.map((e, i) => <li key={i}><span className="text-mut">{dt(e.ts)}</span> <span className={e.level === "alert" ? "text-pink" : e.level === "warn" ? "text-amber" : ""}>{e.message}</span></li>)}
          </ul>
        </div>
        <div className="panel p-4 text-sm">
          <h2 className="mb-2 font-pixel text-xl">Reiniciar la cuenta de práctica</h2>
          <p className="text-mut">Borra posiciones, órdenes e historial de PAPER. No afecta a ninguna cuenta real.</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1"><span className="label">Saldo inicial (USDT)</span><input className="field num" value={bal} onChange={(e) => setBal(e.target.value)} /></label>
            <label className="flex flex-col gap-1"><span className="label">Escribe REINICIAR</span><input className="field" value={conf} onChange={(e) => setConf(e.target.value)} /></label>
          </div>
          <button className="btn btn-danger mt-2" onClick={reset} disabled={conf !== "REINICIAR"}>Reiniciar</button>
          {msg && <p className="mt-2">{msg}</p>}
        </div>
      </div>
    </div>
  );
}
