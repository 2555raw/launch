"use client";
import { useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { useApp } from "../AppState";
import { ROBINHOOD_CHAIN } from "@/lib/chain";

/** The token's contract address, with copy and a link to the chain explorer. */
export function ContractAddress({ address, symbol }: { address: string; symbol?: string }) {
  const { t } = useApp();
  const [copied, setCopied] = useState(false);
  const short = `${address.slice(0, 6)}…${address.slice(-4)}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  }
  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] py-1 pl-3.5 pr-1 text-[13px] text-white/90 backdrop-blur">
      <span className="font-semibold text-[#8fb8ff]">{symbol ? `$${symbol}` : "CA"}</span>
      <span className="mx-1 text-white/30">·</span>
      <span className="font-mono sm:hidden">{short}</span>
      <span className="hidden font-mono sm:inline">{address}</span>
      <button onClick={copy} aria-label={t("Copy contract address")} className="ml-1 grid h-7 w-7 place-items-center rounded-full hover:bg-white/10">
        {copied ? <Check className="h-3.5 w-3.5 text-[#8fb8ff]" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
      <a href={`${ROBINHOOD_CHAIN.explorer}/token/${address}`} target="_blank" rel="noopener noreferrer" aria-label={t("View on the explorer")} className="grid h-7 w-7 place-items-center rounded-full hover:bg-white/10">
        <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </div>
  );
}
