"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useSigner } from "./Providers";
import { balances, planBuy, planSell, type TradePlan } from "@/lib/launchlab";

function nice(n: number, d = 4) {
  return n.toLocaleString("en-US", { maximumFractionDigits: d });
}

export default function TradePanel({ mint, symbol, migrated }: { mint: string; symbol: string; migrated: boolean }) {
  const { signer, mode } = useSigner();
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [amount, setAmount] = useState("");
  const [slip, setSlip] = useState(300);
  const [bal, setBal] = useState<{ sol: number; zec: number; tokens: number } | null>(null);
  const [plan, setPlan] = useState<TradePlan | null>(null);
  const [busy, setBusy] = useState<"" | "quote" | "sign">("");
  const [msg, setMsg] = useState<{ kind: "err" | "ok"; text: string; tx?: string } | null>(null);

  const refresh = useCallback(async () => {
    if (!signer) return setBal(null);
    try { setBal(await balances(signer.publicKey, mint)); } catch { /* keep the last balance */ }
  }, [signer, mint]);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { setPlan(null); }, [side, amount, slip]);

  if (migrated) {
    return (
      <div className="panel">
        <h2>Trade ${symbol}</h2>
        <p className="muted">${symbol} has graduated to its own Raydium pool. Trade it in the Terminal, which routes through Jupiter.</p>
        <Link href={`/pad/terminal?mint=${mint}`} className="btn btn-fire" style={{ width: "100%" }}>Open in Terminal</Link>
      </div>
    );
  }

  const n = Number(amount);
  const valid = n > 0 && isFinite(n);

  const getQuote = async () => {
    if (!signer || !valid) return;
    setBusy("quote"); setMsg(null);
    try {
      setPlan(side === "buy" ? await planBuy(signer, mint, n, slip) : await planSell(signer, mint, n, slip));
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : String(e) });
    } finally { setBusy(""); }
  };

  const sign = async () => {
    if (!plan) return;
    setBusy("sign"); setMsg(null);
    try {
      const tx = await plan.execute();
      setMsg({ kind: "ok", text: side === "buy" ? `Bought ${nice(plan.out, 0)} $${symbol}.` : `Sold for ${nice(plan.out)} ZEC.`, tx });
      setPlan(null); setAmount("");
      refresh();
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : String(e) });
    } finally { setBusy(""); }
  };

  const quick = side === "buy" ? ["0.01", "0.05", "0.1", "0.5"] : ["25%", "50%", "100%"];

  return (
    <div className="panel" style={{ position: "sticky", top: 88 }}>
      <div className="side-toggle" role="group" aria-label="Buy or sell">
        <button type="button" className="buy" aria-pressed={side === "buy"} onClick={() => setSide("buy")}>Buy</button>
        <button type="button" className="sell" aria-pressed={side === "sell"} onClick={() => setSide("sell")}>Sell</button>
      </div>

      <div className="field">
        <label htmlFor="amt">{side === "buy" ? "You pay (ZEC)" : `You sell ($${symbol})`}</label>
        <input id="amt" className="input" inputMode="decimal" placeholder="0.0" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} />
        {bal && (
          <span className="hint">
            Balance: {side === "buy" ? `${nice(bal.zec)} ZEC` : `${nice(bal.tokens, 0)} $${symbol}`} · {nice(bal.sol)} SOL for fees
          </span>
        )}
      </div>
      <div className="quick">
        {quick.map((q) => (
          <button key={q} type="button" onClick={() => {
            if (q.endsWith("%")) setAmount(bal ? String(Math.floor(bal.tokens * Number(q.slice(0, -1)) / 100)) : "");
            else setAmount(q);
          }}>{q.endsWith("%") ? q : `${q} ZEC`}</button>
        ))}
      </div>

      <div className="field">
        <label htmlFor="slip">Slippage</label>
        <select id="slip" className="input" value={slip} onChange={(e) => setSlip(Number(e.target.value))}>
          <option value={100}>1%</option>
          <option value={300}>3%</option>
          <option value={500}>5%</option>
          <option value={1000}>10%</option>
        </select>
      </div>

      {!signer ? (
        mode === "burner"
          ? <Link href="/pad/wallet" className="btn btn-fire" style={{ width: "100%" }}>Make a burner to trade</Link>
          : <p className="notice">Connect a wallet with the button at the top, or switch to a burner in Wallet.</p>
      ) : plan ? (
        <>
          <div className="lines" style={{ marginBottom: 14 }}>
            <div><span>You get about</span><b>{side === "buy" ? `${nice(plan.out, 0)} $${symbol}` : `${nice(plan.out)} ZEC`}</b></div>
            <div><span>At least</span><b>{side === "buy" ? `${nice(plan.minOut, 0)} $${symbol}` : `${nice(plan.minOut)} ZEC`}</b></div>
            <div><span>Signed by</span><b>{mode === "burner" ? "Burner, no pop-up" : "Your wallet"}</b></div>
          </div>
          <button type="button" className="btn btn-fire" style={{ width: "100%" }} onClick={sign} disabled={busy !== ""}>
            {busy === "sign" ? "Sending…" : `Confirm ${side}`}
          </button>
        </>
      ) : (
        <button type="button" className="btn btn-fire" style={{ width: "100%" }} onClick={getQuote} disabled={!valid || busy !== ""}>
          {busy === "quote" ? "Building quote…" : "Get quote"}
        </button>
      )}

      {msg && (
        <p className={`notice ${msg.kind}`} style={{ marginTop: 14 }}>
          {msg.text}{" "}
          {msg.tx && <a href={`https://solscan.io/tx/${msg.tx}`} target="_blank" rel="noreferrer noopener">View on Solscan</a>}
        </p>
      )}
    </div>
  );
}
