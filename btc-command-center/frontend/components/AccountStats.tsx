"use client";
import { sign, usd } from "@/lib/api";
import { useLive } from "@/lib/live";

export function AccountStats() {
  const { account: a } = useLive();
  const items: [string, number | null, boolean][] = [
    ["Balance", a?.balance ?? null, false], ["Equity", a?.equity ?? null, false], ["PnL flotante", a?.unrealized ?? null, true],
    ["PnL hoy", a?.pnl_day ?? null, true], ["PnL semana", a?.pnl_week ?? null, true], ["PnL mes", a?.pnl_month ?? null, true],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
      {items.map(([k, v, signed]) => (
        <div key={k} className="panel p-3">
          <div className="label">{k} <span className="text-amber">paper</span></div>
          <div className={`num text-lg font-semibold ${signed && v != null ? sign(v) : ""}`}>
            {v == null ? "—" : `${signed && v > 0 ? "+" : ""}$${usd(v)}`}
          </div>
        </div>
      ))}
    </div>
  );
}
