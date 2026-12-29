"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Loader2, LogOut, X } from "lucide-react";
import { ROBINHOOD_ADD_PARAMS, ROBINHOOD_CHAIN } from "@/lib/chain";
import { useApp } from "../AppState";
import { discoverEvmWallets, type Eip1193, type WalletOption } from "../auth/wallets";
import { KNOWN_WALLETS } from "../auth/LoginModal";
import { WALLET_LOGOS } from "../auth/walletLogos.generated";

/**
 * Connect a wallet on the launch page. It only asks the wallet for its address
 * and switches it to Robinhood Chain: no signature, no account, nothing sent to
 * the server or stored. Reloading the page forgets it.
 */
export function SoonWallet({ variant = "light" }: { variant?: "light" | "dark" }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const [wallets, setWallets] = useState<WalletOption[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [addr, setAddr] = useState<string | null>(null);
  const [onChain, setOnChain] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setWallets(null);
    discoverEvmWallets().then(setWallets);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function connect(w: WalletOption) {
    setBusy(w.id);
    setErr(null);
    try {
      const accounts = (await w.provider.request({ method: "eth_requestAccounts" })) as string[];
      if (!accounts?.[0]) throw new Error("no account");
      setAddr(accounts[0]);
      setOnChain(await switchChain(w.provider));
      setOpen(false);
    } catch (e) {
      const code = (e as { code?: number }).code;
      setErr(code === 4001 ? t("Request rejected in the wallet.") : t("Could not connect the wallet."));
    } finally {
      setBusy(null);
    }
  }

  const btn =
    variant === "light"
      ? "bg-white text-black hover:bg-white/90 shadow-[0_0_0_1px_rgba(255,255,255,.2),0_8px_30px_rgba(120,168,245,.25)]"
      : "bg-white/[0.08] text-white hover:bg-white/[0.14] ring-1 ring-white/10";

  if (addr) {
    return (
      <div className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13.5px] font-medium ${variant === "light" ? "bg-white text-black" : "bg-white/[0.08] text-white ring-1 ring-white/10"}`}>
        <span className={`h-2 w-2 rounded-full ${onChain ? "bg-emerald-500" : "bg-amber-400"}`} title={onChain ? ROBINHOOD_CHAIN.name : t("Other network")} />
        <span className="font-mono">{addr.slice(0, 6)}…{addr.slice(-4)}</span>
        <button onClick={() => setAddr(null)} aria-label={t("Disconnect")} title={t("Disconnect")} className="-mr-1 rounded-full p-1 opacity-60 hover:opacity-100"><LogOut className="h-3.5 w-3.5" /></button>
      </div>
    );
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className={`inline-flex h-10 items-center rounded-full px-5 text-[13.5px] font-semibold transition ${btn}`}>
        {t("Connect wallet")}
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div ref={box} role="dialog" aria-modal="true" aria-label={t("Connect wallet")} className="w-full max-w-[380px] rounded-[18px] border border-white/10 bg-[#0b0c10] p-5 text-left text-white shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="text-[16px] font-semibold">{t("Connect wallet")}</div>
              <button onClick={() => setOpen(false)} aria-label={t("Close")} className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/5 hover:text-white"><X className="h-4 w-4" /></button>
            </div>
            <p className="mt-1 text-[12.5px] text-neutral-400">{t("Only reads your address. No signature, no transaction, nothing is stored.")}</p>
            <div className="mt-4 space-y-2">
              {!wallets ? (
                <div className="flex h-12 items-center justify-center text-neutral-400"><Loader2 className="h-4 w-4 animate-spin" /></div>
              ) : (
                <>
                  {KNOWN_WALLETS.map((k) => {
                    const w = wallets.find((x) => (k.rdns as readonly string[]).includes(x.id));
                    const logo = <span className="block h-6 w-6 overflow-hidden rounded-[7px]" dangerouslySetInnerHTML={{ __html: WALLET_LOGOS[k.logo] }} />;
                    const cls = "flex h-12 w-full items-center gap-3 rounded-[10px] bg-white/[0.06] px-3.5 text-[14px] font-semibold transition hover:bg-white/[0.1]";
                    return w ? (
                      <button key={k.logo} onClick={() => connect(w)} disabled={!!busy} className={cls}>
                        {logo}<span className="flex-1 text-left">{k.name}</span>
                        {busy === w.id ? <Loader2 className="h-4 w-4 animate-spin text-neutral-400" /> : <span className="text-[12px] text-emerald-400">{t("Detected")}</span>}
                      </button>
                    ) : (
                      <a key={k.logo} href={k.install} target="_blank" rel="noopener noreferrer" className={cls}>
                        {logo}<span className="flex-1">{k.name}</span><span className="text-[12px] text-neutral-400">{t("Install")} ↗</span>
                      </a>
                    );
                  })}
                  {wallets
                    .filter((w) => !KNOWN_WALLETS.some((k) => (k.rdns as readonly string[]).includes(w.id)))
                    .map((w) => (
                      <button key={w.id} onClick={() => connect(w)} disabled={!!busy} className="flex h-12 w-full items-center gap-3 rounded-[10px] bg-white/[0.06] px-3.5 text-[14px] font-semibold transition hover:bg-white/[0.1]">
                        {w.icon ? <img src={w.icon} alt="" className="h-6 w-6 rounded-[7px]" /> : <span className="h-6 w-6 rounded-[7px] bg-white/10" />}
                        <span className="flex-1 text-left">{w.name}</span>
                        {busy === w.id ? <Loader2 className="h-4 w-4 animate-spin text-neutral-400" /> : <Check className="h-4 w-4 text-emerald-400" />}
                      </button>
                    ))}
                </>
              )}
            </div>
            {err && <p role="alert" className="mt-3 text-[12.5px] text-red-400">{err}</p>}
            <p className="mt-4 flex items-center gap-2 text-[12px] text-neutral-500"><img src={ROBINHOOD_CHAIN.logo} alt="" className="h-4 w-4 rounded" /> {t("Connects on Robinhood Chain")}</p>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

/** Ask the wallet to use Robinhood Chain, adding it first if needed. Returns whether it is on it. */
async function switchChain(p: Eip1193): Promise<boolean> {
  try {
    await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: ROBINHOOD_CHAIN.hex }] });
    return true;
  } catch (e) {
    if ((e as { code?: number }).code === 4902) {
      try {
        await p.request({ method: "wallet_addEthereumChain", params: [ROBINHOOD_ADD_PARAMS] });
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}
