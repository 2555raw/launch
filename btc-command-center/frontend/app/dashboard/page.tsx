"use client";
import { useMemo } from "react";
import { CandleChart } from "@/components/CandleChart";
import { TradeTicket } from "@/components/TradeTicket";
import { ActiveTrades } from "@/components/ActiveTrades";
import { SignalCard } from "@/components/SignalCard";
import { MarketStats } from "@/components/MarketStats";
import { AccountStats } from "@/components/AccountStats";
import { usePoll } from "@/lib/live";
import { useBarkSignal } from "@/lib/hooks";
import type { Snapshot } from "@/lib/types";

export default function Dashboard() {
  const snap = usePoll<Snapshot>("/market/snapshot", 30_000);
  const bark = useBarkSignal(60_000);
  const levels = useMemo(() => {
    const s = bark.signal;
    if (!s || s.action === "ESPERAR") return [];
    return [
      { price: s.stop_loss!, color: "#ff5f6d", title: "SL" },
      ...s.take_profits.map((t, i) => ({ price: t, color: "#3ddc97", title: `TP${i + 1}` })),
    ];
  }, [bark.signal]);
  return (
    <div className="flex flex-col gap-4">
      <MarketStats s={snap.data} error={snap.error} />
      <AccountStats />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          <CandleChart levels={levels} />
          <div>
            <div className="mb-2 flex items-center gap-2">
              <h2 className="font-pixel text-xl">Última señal de BARK</h2>
              <button className="btn !min-h-9 ml-auto" onClick={bark.ask} disabled={bark.loading}>{bark.loading ? "Analizando…" : "Actualizar"}</button>
            </div>
            {bark.error && <p className="text-sm text-down">{bark.error}</p>}
            {bark.signal ? <SignalCard s={bark.signal} /> : !bark.error && <p className="text-sm text-mut">BARK está analizando…</p>}
          </div>
        </div>
        <TradeTicket signal={bark.signal} />
      </div>
      <ActiveTrades />
    </div>
  );
}
