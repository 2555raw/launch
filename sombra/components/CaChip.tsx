"use client";

import { useState } from "react";
import { TICKER, TOKEN_MINT } from "@/lib/config";

// The $ZELLY contract address with a copy button. Renders nothing until NEXT_PUBLIC_TOKEN_MINT is set.
export default function CaChip({ variant = "light" }: { variant?: "light" | "glass" | "dark" }) {
  const [done, setDone] = useState(false);
  if (!TOKEN_MINT) return null;
  const short = `${TOKEN_MINT.slice(0, 4)}…${TOKEN_MINT.slice(-4)}`;
  return (
    <button
      type="button"
      className={`ca-chip ${variant}`}
      title={`Copy the $${TICKER} contract address`}
      onClick={async () => {
        await navigator.clipboard.writeText(TOKEN_MINT);
        setDone(true);
        setTimeout(() => setDone(false), 1400);
      }}
    >
      <img src="/logo-64.png" alt="" width={18} height={18} />
      <b>${TICKER}</b>
      <span className="ca-k">CA</span>
      <span className="ca-v">{done ? "Copied!" : variant === "glass" ? TOKEN_MINT : short}</span>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><rect x="9" y="9" width="12" height="12" rx="2.5" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
    </button>
  );
}
