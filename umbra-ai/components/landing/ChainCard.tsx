"use client";
import { useEffect, useState } from "react";
import { Check, ExternalLink, Loader2, Plus } from "lucide-react";
import { ROBINHOOD_ADD_PARAMS, ROBINHOOD_CHAIN } from "@/lib/chain";
import { useApp } from "../AppState";
import { discoverEvmWallets } from "../auth/wallets";

type Status = {
  ok: boolean;
  chainId: number;
  block?: string;
  gasGwei?: string;
  explorer: string;
  gate: { token: string; symbol: string; min: string } | null;
  error?: string;
};

/** Live Robinhood Chain status (read by this server from the public RPC) and an "add network" button. */
export function ChainCard() {
  const { t, openLogin } = useApp();
  const [s, setS] = useState<Status | null>(null);
  const [adding, setAdding] = useState<"idle" | "busy" | "done" | "none" | "error">("idle");

  useEffect(() => {
    const load = () => fetch("/api/chain/status").then((r) => r.json()).then(setS).catch(() => {});
    load();
    const iv = setInterval(load, 12000);
    return () => clearInterval(iv);
  }, []);

  async function addNetwork() {
    setAdding("busy");
    const w = await discoverEvmWallets();
    if (!w.length) return setAdding("none");
    try {
      await w[0].provider.request({ method: "wallet_addEthereumChain", params: [ROBINHOOD_ADD_PARAMS] });
      setAdding("done");
    } catch {
      setAdding("error");
    }
  }

  const rows: [string, React.ReactNode][] = [
    [t("Network"), ROBINHOOD_CHAIN.name],
    [t("Chain ID"), <span key="id" className="font-mono">{ROBINHOOD_CHAIN.id}</span>],
    [t("Latest block"), s?.block ? <span key="b" className="font-mono">#{Number(s.block).toLocaleString("en-US")}</span> : "—"],
    [t("Gas price"), s?.gasGwei ? <span key="g" className="font-mono">{s.gasGwei} gwei</span> : "—"],
    [t("Gas token"), "ETH"],
    [t("Status"), s ? (s.ok ? <span key="s" className="text-emerald-300">● {t("live")}</span> : <span key="s" className="text-amber-300">● {t("RPC unreachable")}</span>) : <Loader2 key="l" className="h-3.5 w-3.5 animate-spin" />],
  ];

  return (
    <div className="w-full max-w-[560px] rounded-2xl border border-white/[0.09] bg-[#121212]/95 p-5 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <img src={ROBINHOOD_CHAIN.logo} alt="" className="h-9 w-9 rounded-lg" />
        <div>
          <div className="text-[15px] font-semibold text-white">Robinhood Chain</div>
          <div className="text-[12px] text-neutral-400">{t("Sign in by signing a message. No transaction, no gas.")}</div>
        </div>
      </div>
      <dl className="mt-4 divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-black/30 text-[13px]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between px-3.5 py-2">
            <dt className="text-neutral-400">{k}</dt>
            <dd className="text-neutral-100">{v}</dd>
          </div>
        ))}
      </dl>
      {s?.gate && (
        <p className="mt-3 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 py-2 text-[12.5px] text-neutral-300">
          {t("Access on this server needs at least {min} {symbol} on Robinhood Chain.", { min: s.gate.min, symbol: s.gate.symbol })}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button onClick={openLogin} className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 py-2 text-[13px] text-neutral-200 transition hover:bg-white/[0.05]">
          {t("Connect wallet")}
        </button>
        <button onClick={addNetwork} disabled={adding === "busy"} className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 py-2 text-[13px] text-neutral-200 transition hover:bg-white/[0.05]">
          {adding === "busy" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : adding === "done" ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {adding === "done" ? t("Network added") : t("Add network to wallet")}
        </button>
        <a href={ROBINHOOD_CHAIN.explorer} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 px-2 py-2 text-[13px] text-neutral-400 hover:text-white">
          {t("Explorer")} <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      {adding === "none" && <p className="mt-2 text-[12px] text-amber-300/90">{t("No wallet found in this browser.")}</p>}
      {adding === "error" && <p className="mt-2 text-[12px] text-amber-300/90">{t("The wallet did not add the network.")}</p>}
    </div>
  );
}
