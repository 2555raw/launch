import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { formatUnits, parseUnits } from "viem";
import { CHAINS, NATIVE, chainById, fetchQuote, fetchStatus, fetchTokens, type Quote, type Token } from "./lifi";
import { useDiscoveredWallets, useWallet, type DiscoveredWallet } from "./wallet";

type Mode = "swap" | "bridge";
type Side = "from" | "to";
type Step = { kind: "idle" } | { kind: "busy"; label: string } | { kind: "done"; hash: string; chain: number } | { kind: "error"; message: string };

const SLIPPAGES = [0.001, 0.005, 0.01];
const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

function fmt(n: number, max = 6) {
  if (!isFinite(n) || n === 0) return "0";
  if (n < 0.000001) return "<0.000001";
  return n.toLocaleString("en-US", { maximumSignificantDigits: max });
}
const usd = (n: number) => (n ? `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}` : "$0");

function errorText(e: unknown) {
  const err = e as { code?: number; message?: string };
  if (err?.code === 4001) return "Request rejected in your wallet.";
  if (err?.code === 4902) return "Add this network to your wallet first, then try again.";
  return err?.message?.split("\n")[0] ?? "Something went wrong.";
}

function TokenLogo({ src, size = 24 }: { src?: string; size?: number }) {
  const [ok, setOk] = useState(true);
  return ok && src ? (
    <img className="k-swap__logo" src={src} alt="" width={size} height={size} onError={() => setOk(false)} />
  ) : (
    <span className="k-swap__logo k-swap__logo--blank" style={{ width: size, height: size }} />
  );
}

/** Swap and bridge any token across chains: LI.FI finds the route, the user's own wallet signs. */
export default function SwapWidget() {
  const wallets = useDiscoveredWallets();
  const w = useWallet();

  const [mode, setMode] = useState<Mode>("swap");
  const [tokens, setTokens] = useState<Record<number, Token[]>>({});
  const [tokensError, setTokensError] = useState<string | null>(null);
  const [fromChain, setFromChain] = useState(8453);
  const [toChain, setToChain] = useState(8453);
  const [fromToken, setFromToken] = useState<Token | null>(null);
  const [toToken, setToToken] = useState<Token | null>(null);
  const [amount, setAmount] = useState("");
  const [slippage, setSlippage] = useState(0.005);
  const [showSettings, setShowSettings] = useState(false);
  const [picker, setPicker] = useState<Side | null>(null);
  const [walletMenu, setWalletMenu] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [balance, setBalance] = useState<bigint | null>(null);
  const [step, setStep] = useState<Step>({ kind: "idle" });

  const destChain = mode === "swap" ? fromChain : toChain;

  // Token lists for every supported chain, once.
  useEffect(() => {
    fetchTokens(CHAINS.map((c) => c.id))
      .then((all) => {
        setTokens(all);
        setFromToken(all[8453]?.find((t) => t.address === NATIVE) ?? null);
        setToToken(all[8453]?.find((t) => t.symbol === "USDC") ?? null);
      })
      .catch(() => setTokensError("Live prices are unavailable here. Open the site on its own domain to trade."));
  }, []);

  // Keep the receive token on the destination chain.
  useEffect(() => {
    if (toToken && toToken.chainId !== destChain) {
      const list = tokens[destChain] ?? [];
      setToToken(list.find((t) => t.symbol === toToken.symbol) ?? list.find((t) => t.symbol === "USDC") ?? list[0] ?? null);
    }
  }, [destChain, toToken, tokens]);

  const amountWei = useMemo(() => {
    if (!fromToken || !amount) return 0n;
    try {
      return parseUnits(amount, fromToken.decimals);
    } catch {
      return 0n;
    }
  }, [amount, fromToken]);

  // Live quote once a wallet is connected (LI.FI needs the sender's address).
  useEffect(() => {
    setQuote(null);
    setQuoteError(null);
    if (!w.account || !fromToken || !toToken || amountWei === 0n) return;
    const ctrl = new AbortController();
    setQuoting(true);
    const t = setTimeout(() => {
      fetchQuote(
        { fromChain, toChain: destChain, fromToken: fromToken.address, toToken: toToken.address, fromAmount: amountWei.toString(), fromAddress: w.account!, slippage },
        ctrl.signal,
      )
        .then(setQuote)
        .catch((e) => !ctrl.signal.aborted && setQuoteError(errorText(e)))
        .finally(() => !ctrl.signal.aborted && setQuoting(false));
    }, 450);
    return () => {
      ctrl.abort();
      clearTimeout(t);
    };
  }, [w.account, fromToken, toToken, amountWei, fromChain, destChain, slippage]);

  // Balance of the selected token when the wallet is on that chain.
  useEffect(() => {
    setBalance(null);
    if (!w.account || !fromToken || w.chainId !== fromToken.chainId) return;
    w.balanceOf(fromToken.address, fromToken.address === NATIVE).then(setBalance).catch(() => setBalance(null));
  }, [w.account, w.chainId, fromToken, w.balanceOf, step.kind]);

  const fromUsd = fromToken?.priceUSD ? Number(amount || 0) * Number(fromToken.priceUSD) : 0;
  const receive = quote
    ? Number(formatUnits(BigInt(quote.estimate.toAmount), toToken?.decimals ?? 18))
    : toToken?.priceUSD && Number(toToken.priceUSD) > 0
      ? fromUsd / Number(toToken.priceUSD)
      : 0;
  const receiveUsd = quote?.estimate.toAmountUSD ? Number(quote.estimate.toAmountUSD) : receive * Number(toToken?.priceUSD ?? 0);
  const gasUsd = (quote?.estimate.gasCosts ?? []).reduce((s, g) => s + Number(g.amountUSD ?? 0), 0);
  const insufficient = balance !== null && amountWei > balance;

  function flip() {
    if (mode === "bridge") {
      setFromChain(toChain);
      setToChain(fromChain);
    }
    setFromToken(toToken);
    setToToken(fromToken);
    setAmount("");
  }

  function pick(t: Token) {
    if (picker === "from") {
      setFromToken(t);
      setFromChain(t.chainId);
      if (mode === "swap") setToChain(t.chainId);
    } else {
      setToToken(t);
      if (mode === "bridge") setToChain(t.chainId);
    }
    setPicker(null);
  }

  async function connect(dw: DiscoveredWallet) {
    setWalletMenu(false);
    try {
      await w.connect(dw);
    } catch (e) {
      setStep({ kind: "error", message: errorText(e) });
    }
  }

  async function execute() {
    if (!quote || !fromToken || !toToken || !w.account) return;
    try {
      setStep({ kind: "busy", label: "Switch network in your wallet…" });
      await w.switchChain(fromChain);
      // Quotes expire after about a minute: always sign a fresh one.
      setStep({ kind: "busy", label: "Refreshing price…" });
      const fresh = await fetchQuote({ fromChain, toChain: destChain, fromToken: fromToken.address, toToken: toToken.address, fromAmount: amountWei.toString(), fromAddress: w.account, slippage });
      if (fromToken.address !== NATIVE) {
        const current = await w.allowance(fromToken.address, fresh.estimate.approvalAddress);
        if (current < amountWei) {
          setStep({ kind: "busy", label: `Approve ${fromToken.symbol} in your wallet…` });
          const approval = await w.approve(fromToken.address, fresh.estimate.approvalAddress, amountWei);
          setStep({ kind: "busy", label: "Waiting for approval…" });
          await w.waitForReceipt(approval);
        }
      }
      setStep({ kind: "busy", label: "Confirm the swap in your wallet…" });
      const tx = fresh.transactionRequest;
      const hash = await w.sendTransaction({ to: tx.to, data: tx.data, value: tx.value, gas: tx.gasLimit });
      setStep({ kind: "busy", label: "Waiting for confirmation…" });
      await w.waitForReceipt(hash);
      if (destChain !== fromChain) {
        setStep({ kind: "busy", label: "Bridging, this can take a few minutes…" });
        for (;;) {
          const s = await fetchStatus(hash, fromChain, destChain, fresh.tool).catch(() => ({ status: "PENDING" as const, substatusMessage: undefined }));
          if (s.status === "DONE") break;
          if (s.status === "FAILED") throw new Error(s.substatusMessage ?? "The bridge transfer failed.");
          await new Promise((r) => setTimeout(r, 5000));
        }
      }
      setStep({ kind: "done", hash, chain: fromChain });
      setAmount("");
    } catch (e) {
      setStep({ kind: "error", message: errorText(e) });
    }
  }

  const busy = step.kind === "busy";
  let cta: { label: string; disabled: boolean; onClick?: () => void };
  if (!w.account) cta = { label: "Connect", disabled: false, onClick: () => setWalletMenu(true) };
  else if (!fromToken || !toToken) cta = { label: "Select tokens", disabled: true };
  else if (amountWei === 0n) cta = { label: "Enter an amount", disabled: true };
  else if (insufficient) cta = { label: `Not enough ${fromToken.symbol}`, disabled: true };
  else if (busy) cta = { label: step.label, disabled: true };
  else if (quoting) cta = { label: "Finding the best route…", disabled: true };
  else if (!quote) cta = { label: quoteError ? "No route found" : "Enter an amount", disabled: true };
  else cta = { label: mode === "bridge" ? "Bridge" : "Swap", disabled: false, onClick: execute };

  return (
    <div className="k-swap">
      <div className="k-swap__top">
        <div className="k-swap__tabs" role="tablist">
          {(["swap", "bridge"] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              className={mode === m ? "is-active" : ""}
              onClick={() => {
                setMode(m);
                setToChain(m === "bridge" ? (fromChain === 42161 ? 8453 : 42161) : fromChain);
              }}
            >
              {m === "swap" ? "Swap" : "Bridge"}
            </button>
          ))}
        </div>
        <div className="k-swap__actions">
          {w.account && (
            <button type="button" className="k-swap__account" onClick={w.disconnect} title="Disconnect">
              {w.wallet?.info.icon && <img src={w.wallet.info.icon} alt="" width={16} height={16} />}
              {shortAddr(w.account)}
            </button>
          )}
          <button type="button" className="k-swap__gear" aria-label="Slippage settings" aria-expanded={showSettings} onClick={() => setShowSettings((s) => !s)}>
            ⚙
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showSettings && (
          <motion.div className="k-swap__settings" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <span>Max slippage</span>
            <div>
              {SLIPPAGES.map((s) => (
                <button key={s} type="button" className={slippage === s ? "is-active" : ""} onClick={() => setSlippage(s)}>
                  {s * 100}%
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="k-swap__box">
        <div className="k-swap__label">
          <span>Send</span>
          {balance !== null && fromToken && (
            <button type="button" className="k-swap__max" onClick={() => setAmount(formatUnits(balance, fromToken.decimals))}>
              Balance {fmt(Number(formatUnits(balance, fromToken.decimals)))} · Max
            </button>
          )}
        </div>
        <div className="k-swap__row">
          <input
            inputMode="decimal"
            placeholder="0"
            value={amount}
            aria-label="Amount to send"
            onChange={(e) => {
              if (!/^\d*[.,]?\d*$/.test(e.target.value)) return;
              setAmount(e.target.value.replace(",", "."));
              if (step.kind !== "busy") setStep({ kind: "idle" });
            }}
          />
          <button type="button" className="k-swap__token" onClick={() => setPicker("from")}>
            <TokenLogo src={fromToken?.logoURI} />
            {fromToken?.symbol ?? "Select"} <span aria-hidden="true">⌄</span>
          </button>
        </div>
        <div className="k-swap__meta">
          <span>{usd(fromUsd)}</span>
          <span>on {chainById(fromChain)?.name}</span>
        </div>
      </div>

      <button type="button" className="k-swap__flip" aria-label="Swap direction" onClick={flip}>
        ⇅
      </button>

      <div className="k-swap__box">
        <div className="k-swap__label"><span>Receive</span></div>
        <div className="k-swap__row">
          <output className={quoting ? "is-loading" : ""}>{fmt(receive)}</output>
          <button type="button" className="k-swap__token" onClick={() => setPicker("to")}>
            <TokenLogo src={toToken?.logoURI} />
            {toToken?.symbol ?? "Select"} <span aria-hidden="true">⌄</span>
          </button>
        </div>
        <div className="k-swap__meta">
          <span>{!w.account && receive ? "≈ " : ""}{usd(receiveUsd)}</span>
          {mode === "bridge" ? (
            <select value={toChain} aria-label="Destination network" onChange={(e) => setToChain(Number(e.target.value))}>
              {CHAINS.filter((c) => c.id !== fromChain).map((c) => (
                <option key={c.id} value={c.id}>on {c.name}</option>
              ))}
            </select>
          ) : (
            <span>on {chainById(destChain)?.name}</span>
          )}
        </div>
      </div>

      {quote && (
        <dl className="k-swap__route">
          <div><dt>Route</dt><dd><TokenLogo src={quote.toolDetails.logoURI} size={14} /> {quote.toolDetails.name}</dd></div>
          <div><dt>Minimum received</dt><dd>{fmt(Number(formatUnits(BigInt(quote.estimate.toAmountMin), toToken?.decimals ?? 18)))} {toToken?.symbol}</dd></div>
          <div><dt>Network fee</dt><dd>{usd(gasUsd)}</dd></div>
          {quote.estimate.executionDuration > 60 && <div><dt>Time</dt><dd>~{Math.round(quote.estimate.executionDuration / 60)} min</dd></div>}
        </dl>
      )}

      <button type="button" className="k-swap__cta" disabled={cta.disabled} onClick={cta.onClick}>
        {cta.label}
      </button>

      {quoteError && !busy && <p className="k-swap__note k-swap__note--error">{quoteError}</p>}
      {tokensError && <p className="k-swap__note k-swap__note--error">{tokensError}</p>}
      {step.kind === "error" && <p className="k-swap__note k-swap__note--error">{step.message}</p>}
      {step.kind === "done" && (
        <p className="k-swap__note k-swap__note--ok">
          Done.{" "}
          <a href={`${chainById(step.chain)?.explorer}/tx/${step.hash}`} target="_blank" rel="noopener noreferrer">View transaction</a>
        </p>
      )}
      <p className="k-swap__note">
        Routes are priced live across DEXs and bridges by LI.FI. Non-custodial: every transaction is signed in your own wallet. Kite adds no fee.
      </p>

      <AnimatePresence>
        {picker && (
          <TokenPicker
            tokens={tokens}
            chain={picker === "from" ? fromChain : destChain}
            lockChain={picker === "to" && mode === "swap" ? fromChain : null}
            onPick={pick}
            onClose={() => setPicker(null)}
          />
        )}
        {walletMenu && (
          <Sheet title="Connect a wallet" onClose={() => setWalletMenu(false)}>
            {wallets.length === 0 ? (
              <p className="k-swap__empty">No browser wallet found. Install MetaMask, Rabby, Coinbase Wallet or another EVM wallet, then reload this page.</p>
            ) : (
              <ul className="k-swap__list">
                {wallets.map((dw) => (
                  <li key={dw.info.uuid}>
                    <button type="button" onClick={() => connect(dw)}>
                      {dw.info.icon ? <img src={dw.info.icon} alt="" width={28} height={28} /> : <span className="k-swap__logo k-swap__logo--blank" />}
                      {dw.info.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Sheet>
        )}
      </AnimatePresence>
    </div>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <motion.div className="k-swap__sheet" role="dialog" aria-label={title} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="k-swap__sheet-inner" initial={{ y: 16 }} animate={{ y: 0 }} exit={{ y: 16 }}>
        <div className="k-swap__sheet-head">
          <strong>{title}</strong>
          <button type="button" aria-label="Close" onClick={onClose}>×</button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}

function TokenPicker({
  tokens, chain, lockChain, onPick, onClose,
}: { tokens: Record<number, Token[]>; chain: number; lockChain: number | null; onPick: (t: Token) => void; onClose: () => void }) {
  const [active, setActive] = useState(lockChain ?? chain);
  const [query, setQuery] = useState("");
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = tokens[active] ?? [];
    const hits = q ? all.filter((t) => t.symbol.toLowerCase().includes(q) || t.name.toLowerCase().includes(q) || t.address.toLowerCase() === q) : all;
    return hits.slice(0, 80);
  }, [tokens, active, query]);
  return (
    <Sheet title="Select a token" onClose={onClose}>
      {!lockChain && (
        <div className="k-swap__chains">
          {CHAINS.map((c) => (
            <button key={c.id} type="button" className={active === c.id ? "is-active" : ""} onClick={() => setActive(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
      )}
      <input className="k-swap__search" autoFocus placeholder="Search name or paste address" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search tokens" />
      <ul className="k-swap__list k-swap__list--tokens">
        {list.map((t) => (
          <li key={t.address}>
            <button type="button" onClick={() => onPick(t)}>
              <TokenLogo src={t.logoURI} size={28} />
              <span className="k-swap__tok">
                <strong>{t.symbol}</strong>
                <small>{t.name}</small>
              </span>
              {t.priceUSD && Number(t.priceUSD) > 0 && <small className="k-swap__price">${fmt(Number(t.priceUSD), 5)}</small>}
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="k-swap__empty">{Object.keys(tokens).length ? "No tokens match." : "Loading tokens…"}</li>}
      </ul>
    </Sheet>
  );
}
