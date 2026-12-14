"use client";
import { useState } from "react";
import { ApiError, api, post, px, usd } from "@/lib/api";
import { useLive } from "@/lib/live";
import type { Signal } from "@/lib/types";

type Preview = { ok: boolean; errors: string[]; price_last: number; price_age_s: number; estimated_entry?: number;
  notional?: number; margin?: number; fee_open?: number; liq_price?: number; slippage_vs_last_pct?: number;
  loss_at_sl?: number; profit_at_tps?: number[] };

const num = (s: string) => (s.trim() === "" ? null : Number(s));

export function TradeTicket({ signal }: { signal?: Signal | null }) {
  const { price, account, notify } = useLive();
  const [side, setSide] = useState<"long" | "short">("long");
  const [type, setType] = useState<"market" | "limit">("market");
  const [qty, setQty] = useState("0.01");
  const [lev, setLev] = useState("5");
  const [limit, setLimit] = useState("");
  const [sl, setSl] = useState("");
  const [tps, setTps] = useState(["", "", ""]);
  const [riskPct, setRiskPct] = useState("1");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [coid, setCoid] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [dup, setDup] = useState(false);

  const body = () => ({
    side, type, qty: Number(qty), leverage: Number(lev), limit_price: type === "limit" ? num(limit) : null,
    stop_loss: num(sl), take_profits: tps.map(num).filter((x): x is number => x != null), client_order_id: coid,
    allow_duplicate: dup,
  });

  const fromSignal = () => {
    if (!signal || signal.action === "ESPERAR") return;
    setSide(signal.action === "LONG" ? "long" : "short");
    setType("market");
    setSl(String(signal.stop_loss));
    setTps([0, 1, 2].map((i) => (signal.take_profits[i] != null ? String(signal.take_profits[i]) : "")));
    setLev(String(Math.min(Number(lev) || 1, signal.max_leverage ?? 1)));
    setPreview(null);
  };

  const sizeByRisk = async () => {
    const entry = type === "limit" ? num(limit) : price?.last;
    const stop = num(sl);
    if (!entry || !stop) return setErrors(["Para calcular el tamaño necesito precio de entrada y Stop Loss."]);
    try {
      const r = await api<{ qty: number; risk_usd: number }>(`/paper/size?entry=${entry}&stop=${stop}&risk_pct=${riskPct}`);
      setQty(String(r.qty));
      setErrors([]);
      setPreview(null);
    } catch (e) {
      setErrors(e instanceof ApiError ? e.errors : [String(e)]);
    }
  };

  const doPreview = async () => {
    setBusy(true);
    try {
      const id = crypto.randomUUID();
      setCoid(id);
      const p = await post<Preview>("/paper/orders/preview", { ...body(), client_order_id: id });
      setPreview(p);
      setErrors(p.errors);
    } catch (e) {
      setErrors(e instanceof ApiError ? e.errors : [String(e)]);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    try {
      const r = await post<{ order: { status: string; id: number }; duplicate: boolean }>("/paper/orders", body());
      notify({ level: "info", kind: "order", message: r.duplicate ? "Esa orden ya se había enviado: no se duplicó."
        : `Orden PAPER ${r.order.status === "filled" ? "ejecutada" : "en espera"} (#${r.order.id})` });
      setPreview(null);
      setCoid(null);
      setDup(false);
    } catch (e) {
      setErrors(e instanceof ApiError ? e.errors : [String(e)]);
      setPreview(null);
    } finally {
      setBusy(false);
    }
  };

  const F = ({ id, label, value, set, ph }: { id: string; label: string; value: string; set: (v: string) => void; ph?: string }) => (
    <label className="flex flex-col gap-1" htmlFor={id}>
      <span className="label">{label}</span>
      <input id={id} className="field num" inputMode="decimal" value={value} placeholder={ph}
        onChange={(e) => { set(e.target.value); setPreview(null); }} />
    </label>
  );

  return (
    <div className="panel flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-pixel text-xl">Orden</h2>
        <span className="rounded bg-amber/15 px-2 py-0.5 text-xs font-bold text-amber">PAPER · BTC-USDT</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button className={`btn ${side === "long" ? "btn-up" : ""}`} onClick={() => { setSide("long"); setPreview(null); }}>LONG</button>
        <button className={`btn ${side === "short" ? "btn-down" : ""}`} onClick={() => { setSide("short"); setPreview(null); }}>SHORT</button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(["market", "limit"] as const).map((t) => (
          <button key={t} className={`btn ${type === t ? "!border-neon text-neon" : ""}`} onClick={() => { setType(t); setPreview(null); }}>
            {t === "market" ? "Market" : "Limit"}
          </button>
        ))}
      </div>
      {type === "limit" && F({ id: "limit", label: "Precio limit", value: limit, set: setLimit, ph: px(price?.last) })}
      <div className="grid grid-cols-2 gap-2">
        {F({ id: "qty", label: "Tamaño (BTC)", value: qty, set: setQty })}
        {F({ id: "lev", label: `Apalancamiento (máx. ${account?.risk.max_leverage ?? "—"})`, value: lev, set: setLev })}
      </div>
      {F({ id: "sl", label: "Stop Loss (obligatorio)", value: sl, set: setSl })}
      <div className="grid grid-cols-3 gap-2">
        {tps.map((v, i) => F({ id: `tp${i}`, label: `TP${i + 1}`, value: v, set: (x) => setTps((a) => a.map((y, j) => (j === i ? x : y))) }))}
      </div>
      <div className="flex items-end gap-2">
        <div className="w-24">{F({ id: "riskpct", label: "Riesgo %", value: riskPct, set: setRiskPct })}</div>
        <button className="btn flex-1" onClick={sizeByRisk}>Calcular tamaño por riesgo</button>
      </div>
      {signal && signal.action !== "ESPERAR" && (
        <button className="btn" onClick={fromSignal}>Rellenar con la señal de BARK ({signal.action})</button>
      )}
      {errors.length > 0 && (
        <ul className="space-y-1 rounded-lg bg-down/10 p-3 text-sm text-down">{errors.map((e, i) => <li key={i}>• {e}</li>)}</ul>
      )}
      {errors.some((e) => e.includes("duplicado")) && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={dup} onChange={(e) => setDup(e.target.checked)} /> Sí, quiero enviar otra orden igual
        </label>
      )}
      <button className="btn btn-neon" onClick={doPreview} disabled={busy}>Revisar orden</button>

      {preview?.ok && (
        <div className="rounded-xl border border-neon/50 bg-bg p-3 text-sm" role="dialog" aria-label="Confirmar orden">
          <div className="mb-2 font-semibold">Resumen antes de confirmar</div>
          {[
            ["Dirección", `${side.toUpperCase()} ${qty} BTC x${lev} (${type})`],
            ["Entrada estimada", `${px(preview.estimated_entry)} (desliz. ${preview.slippage_vs_last_pct?.toFixed(3)} %)`],
            ["Nocional / margen", `$${usd(preview.notional)} / $${usd(preview.margin)}`],
            ["Comisión de apertura", `$${usd(preview.fee_open)}`],
            ["Liquidación", px(preview.liq_price)],
            ["Pérdida si salta el SL", `−$${usd(preview.loss_at_sl)}`],
            ...(preview.profit_at_tps ?? []).map((p, i) => [`Beneficio en TP${i + 1}`, `+$${usd(p)}`]),
            ["Precio usado", `${px(preview.price_last)} (hace ${preview.price_age_s} s)`],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2 py-0.5"><span className="text-mut">{k}</span><span className="num text-right">{v}</span></div>
          ))}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button className="btn" onClick={() => setPreview(null)}>Cancelar</button>
            <button className={`btn ${side === "long" ? "btn-up" : "btn-down"}`} onClick={confirm} disabled={busy}>Confirmar orden PAPER</button>
          </div>
        </div>
      )}
    </div>
  );
}
