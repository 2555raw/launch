"use client";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useLive } from "@/lib/live";

const FIELDS: [string, string, string][] = [
  ["max_leverage", "Apalancamiento máximo", "1–50"],
  ["max_risk_per_trade_pct", "Riesgo máximo por operación (%)", "hasta 5"],
  ["daily_loss_limit_pct", "Límite de pérdida diaria (%)", "hasta 20"],
  ["max_exposure_x", "Exposición máxima (× equity)", "hasta 10"],
];

const ENV: [string, string][] = [
  ["ANTHROPIC_API_KEY (opcional)", "Alternativa a guardar la API Key en la sección IA privada; si existe, tiene prioridad"],
  ["BINANCE_API_KEY / BINANCE_API_SECRET", "Modo LIVE en Binance Futures, sin permiso de retiro (fase 6)"],
  ["BYBIT_API_KEY / BYBIT_API_SECRET", "Modo LIVE en Bybit, sin permiso de retiro (fase 6)"],
  ["LIVE_TRADING_ENABLED=false", "Interruptor maestro del modo real (fase 6)"],
  ["TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID", "Avisos al móvil (fase 7)"],
];

export function TradingSettings() {
  const { account } = useLive();
  const [vals, setVals] = useState<Record<string, string>>({});
  const [sl, setSl] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const loaded = !!account;
  useEffect(() => {
    if (!account || Object.keys(vals).length) return;
    setVals(Object.fromEntries(FIELDS.map(([k]) => [k, String(account.risk[k])])));
    setSl(Boolean(account.risk.require_stop_loss));
  }, [account, vals]);
  const save = async () => {
    try {
      const body = Object.fromEntries(FIELDS.map(([k]) => [k, Number(vals[k])]));
      await api("/paper/risk", { method: "PUT", body: JSON.stringify({ ...body, require_stop_loss: sl }) });
      setMsg("Límites guardados.");
    } catch (e) { setMsg(e instanceof ApiError ? e.errors.join(" ") : String(e)); }
  };
  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="panel p-4">
        <h2 className="font-pixel text-xl">Modo de trading</h2>
        <p className="mt-2"><b className="text-amber">PAPER</b> activo: precios reales de OKX, ejecución simulada.</p>
        <p className="mt-1 text-mut">El modo LIVE no existe todavía (fase 6). Cuando exista estará apagado por defecto, se activará solo en el servidor y cada orden real pedirá confirmación con un resumen.</p>
      </div>
      <div className="panel p-4">
        <h2 className="font-pixel text-xl">Límites de riesgo</h2>
        <p className="mt-1 text-mut">Los aplica el Order Gateway del backend a cada orden, venga de ti o de un agente. Los techos no se pueden superar.</p>
        {!loaded ? <p className="mt-2 text-mut">Cargando…</p> : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {FIELDS.map(([k, label, hint]) => (
              <label key={k} className="flex flex-col gap-1"><span className="label">{label} · {hint}</span>
                <input className="field num" inputMode="decimal" value={vals[k] ?? ""} onChange={(e) => setVals((v) => ({ ...v, [k]: e.target.value }))} /></label>
            ))}
            <label className="flex items-center gap-2"><input type="checkbox" checked={sl} onChange={(e) => setSl(e.target.checked)} /> Stop Loss obligatorio</label>
          </div>
        )}
        <button className="btn btn-neon mt-3" onClick={save} disabled={!loaded}>Guardar límites</button>
        {msg && <p className="mt-2">{msg}</p>}
        <p className="mt-2 text-xs text-mut">De momento se guardan en memoria del backend: al reiniciarlo vuelven a los valores por defecto (se guardarán en la base de datos en la fase 10).</p>
      </div>
      <div className="panel p-4">
        <h2 className="font-pixel text-xl">Credenciales (solo en el backend)</h2>
        <p className="mt-1 text-mut">Nunca se escriben aquí. Van como variables de entorno del servidor; esta página no las ve.</p>
        <ul className="mt-2 space-y-1">{ENV.map(([k, v]) => <li key={k}><code className="text-neon">{k}</code> — {v}</li>)}</ul>
      </div>
    </div>
  );
}
