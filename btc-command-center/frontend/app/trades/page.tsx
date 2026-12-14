"use client";
import { ActiveTrades } from "@/components/ActiveTrades";
import { AccountStats } from "@/components/AccountStats";

export default function Trades() {
  return <div className="flex flex-col gap-4"><AccountStats /><ActiveTrades /></div>;
}
