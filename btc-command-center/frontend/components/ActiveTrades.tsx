"use client";
import { useState } from "react";
import { ApiError, api, post, px, sign, usd } from "@/lib/api";
import { useLive } from "@/lib/live";
import type { Position } from "@/lib/types";

function Row({ p, onErr }: { p: Position; onErr: (e: string[]) => void }) {
  const { notify } = useLive();
  const [sl, setSl] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await f(); notify({ level: "info", kind: "manual", message: ok }); onErr([]); }
    catch (e) { onErr(e instanceof ApiError ? e.errors : [String(e)]); }
    finally { setBusy(false); }
  };
  const patch = (body: object) => api(`/paper/positions/${p.id}`, { method: "PATCH", body: JSON.stringify(body) });
  const long = p.side === "long";
  const dist = p.stop_loss ? Math.abs(p.mark - p.stop_loss) / p.mark * 100 : null;
  return (
    <tr className="border-b border-line/60 align-top">
      <td className="py-2 pr-3"><b className={long ? "text-up" : "text-down"}>{p.side.toUpperCase()}</b> <span className="text-mut">#{p.id} x{p.leverage}</span></td>
      <td className="num pr-3">{p.qty}</td>
      <td className="num pr-3">{px(p.entry_price)}</td>
      <td className="num pr-3">{px(p.mark)}</td>
      <td className="num pr-3 text-down">{px(p.stop_loss)}{dist != null && <div className="text-xs text-mut">a {dist.toFixed(2)} %</div>}</td>
      <td className="num pr-3">{p.take_profits.map((t, i) => <div key={i} className={t.hit ? "text-mut line-through" : "text-up"}>{px(t.price)}</div>)}</td>
      <td className={`num pr-3 ${sign(p.unrealized_pnl)}`}>{usd(p.unrealized_pnl)}<div className="text-xs">{p.roe_pct.toFixed(2)} % ROE</div></td>
      <td className="num pr-3">{p.initial_risk != null ? `$${usd(p.initial_risk)}` : "—"}{p.r_multiple != null && <div className="text-xs text-mut">{p.r_multiple.toFixed(2)} R</div>}</td>
      <td className="pr-3 text-xs">{p.state ?? "—"}<div className="text-mut">liq {px(p.liq_price)}</div></td>
      <td className="py-2">
        <div className="flex flex-wrap gap-1">
          <button className="btn !min-h-9" disabled={busy} onClick={() => run(() => post(`/paper/positions/${p.id}/close`, { portion: 1 }), `Posición #${p.id} cerrada`)}>Cerrar</button>
          <button className="btn !min-h-9" disabled={busy} onClick={() => run(() => post(`/paper/positions/${p.id}/close`, { portion: 0.5 }), `Cerrado el 50 % de #${p.id}`)}>50 %</button>
          <button className="btn !min-h-9" disabled={busy} onClick={() => run(() => patch({ stop_loss: p.entry_price }), `SL de #${p.id} a break even`)}>SL a BE</button>
        </div>
        <div className="mt-1 flex gap-1">
          <input className="field num !min-h-9 w-28" aria-label="Nuevo Stop Loss" placeholder="nuevo SL" inputMode="decimal" value={sl} onChange={(e) => setSl(e.target.value)} />
          <button className="btn !min-h-9" disabled={busy || !sl} onClick={() => run(() => patch({ stop_loss: Number(sl) }), `SL de #${p.id} movido`)}>Mover</button>
        </div>
      </td>
    </tr>
  );
}

export function ActiveTrades() {
  const { account, notify } = useLive();
  const [errors, setErrors] = useState<string[]>([]);
  const [arm, setArm] = useState(false);
  const pos = account?.positions ?? [];
  const orders = account?.open_orders ?? [];

  const emergency = async () => {
    try {
      const r = await post<{ cancelled_orders: number; closed_positions: unknown[] }>("/paper/emergency");
      setErrors([]);
      notify({ level: "alert", kind: "emergency", message: `Emergencia: ${r.cancelled_orders} órdenes canceladas y ${r.closed_positions.length} posiciones cerradas.` });
    } catch (e) { setErrors(e instanceof ApiError ? e.errors : [String(e)]); }
    setArm(false);
  };
  const resume = async () => {
    try { await post("/paper/resume"); notify({ level: "info", kind: "resume", message: "Cuenta reactivada" }); }
    catch (e) { setErrors(e instanceof ApiError ? e.errors : [String(e)]); }
  };

  return (
    <div className="panel p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="font-pixel text-xl">Active Trades</h2>
        <span className="text-sm text-mut">{pos.length} abiertas · {orders.length} órdenes en espera</span>
        <div className="ml-auto flex gap-2">
          {account?.halted && <button className="btn" onClick={resume}>Reactivar cuenta</button>}
          {!arm ? <button className="btn btn-danger" onClick={() => setArm(true)}>Botón de emergencia</button> : (
            <>
              <button className="btn" onClick={() => setArm(false)}>Cancelar</button>
              <button className="btn btn-danger" onClick={emergency}>Sí: cancelar todo y cerrar todo</button>
            </>
          )}
        </div>
      </div>
      {errors.length > 0 && <ul className="mb-3 rounded-lg bg-down/10 p-3 text-sm text-down">{errors.map((e, i) => <li key={i}>• {e}</li>)}</ul>}
      {pos.length === 0 ? <p className="text-sm text-mut">No hay operaciones abiertas.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="text-xs text-mut"><tr>
              {["Operación", "Tamaño", "Entrada", "Actual", "Stop Loss", "Take Profits", "PnL flotante", "Riesgo inicial", "Estado", "Acciones"].map((h) => <th key={h} className="pr-3 pb-2 font-normal">{h}</th>)}
            </tr></thead>
            <tbody>{pos.map((p) => <Row key={p.id} p={p} onErr={setErrors} />)}</tbody>
          </table>
        </div>
      )}
      {orders.length > 0 && (
        <div className="mt-4">
          <div className="label mb-1">Órdenes limit en espera</div>
          {orders.map((o) => (
            <div key={o.id} className="flex flex-wrap items-center gap-3 border-b border-line/60 py-2 text-sm">
              <b className={o.side === "long" ? "text-up" : "text-down"}>{o.side.toUpperCase()}</b>
              <span className="num">{o.qty} BTC a {px(o.limit_price)}</span>
              <span className="num text-mut">SL {px(o.stop_loss)}</span>
              <button className="btn !min-h-9 ml-auto" onClick={async () => {
                try { await api(`/paper/orders/${o.id}`, { method: "DELETE" }); } catch (e) { setErrors(e instanceof ApiError ? e.errors : [String(e)]); }
              }}>Cancelar</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
