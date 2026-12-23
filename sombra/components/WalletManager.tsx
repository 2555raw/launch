"use client";

import { useCallback, useEffect, useState } from "react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useSigner } from "./Providers";
import CopyChip from "./CopyChip";
import { balances } from "@/lib/launchlab";
import { quote, sendToDeposit, status, toBase, type Quote } from "@/lib/intents";

function nice(n: number, d = 4) {
  return n.toLocaleString("en-US", { maximumFractionDigits: d });
}

function Burner() {
  const { burner, newBurner, burnBurner, exportBurner, importBurner, mode, setMode } = useSigner();
  const [shown, setShown] = useState<string | null>(null);
  const [imp, setImp] = useState("");
  const [err, setErr] = useState("");

  return (
    <div className="panel">
      <h2>Who signs</h2>
      <div className="side-toggle" role="group" aria-label="Signing wallet">
        <button type="button" className="buy" aria-pressed={mode === "burner"} onClick={() => setMode("burner")}>Burner</button>
        <button type="button" className="buy" aria-pressed={mode === "wallet"} onClick={() => setMode("wallet")}>My wallet</button>
      </div>

      {mode === "wallet" ? (
        <>
          <p className="muted">Phantom, Solflare or any Solana wallet. Every trade asks for a signature, and everything it does is tied to that wallet.</p>
          <WalletMultiButton />
        </>
      ) : burner ? (
        <>
          <div className="field">
            <label>Burner address</label>
            <div className="addr">{burner.publicKey.toBase58()}</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <CopyChip value={burner.publicKey.toBase58()} />
              <a className="copy-btn" href={`https://solscan.io/account/${burner.publicKey.toBase58()}`} target="_blank" rel="noreferrer noopener">Solscan</a>
            </div>
          </div>
          <p className="notice">
            Its key lives only in this browser's storage. Clearing site data, or losing this device, loses whatever is in it. Export the key first.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShown(shown ? null : exportBurner())}>{shown ? "Hide key" : "Export key"}</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => {
              if (confirm("Make a new burner? The current one stays only if you exported its key.")) newBurner();
            }}>New burner</button>
            <button type="button" className="btn btn-ghost btn-sm" style={{ color: "var(--down)" }} onClick={() => {
              if (confirm("Burn this wallet? Its key is deleted from this browser. Anything still in it is lost unless you exported the key.")) burnBurner();
            }}>Burn it</button>
          </div>
          {shown && (
            <div className="field" style={{ marginTop: 14 }}>
              <label>Secret key (base58): import it into Phantom or Solflare to recover the burner</label>
              <div className="addr" style={{ filter: "blur(4px)", transition: "filter .2s" }} onMouseEnter={(e) => (e.currentTarget.style.filter = "none")} onMouseLeave={(e) => (e.currentTarget.style.filter = "blur(4px)")}>{shown}</div>
              <CopyChip value={shown} />
            </div>
          )}
        </>
      ) : (
        <>
          <p className="muted">A fresh Solana keypair, made right here. It is not linked to any wallet you own, and it signs trades without a pop-up.</p>
          <button type="button" className="btn btn-fire" onClick={newBurner}>Make a burner wallet</button>
          <div className="field" style={{ marginTop: 22 }}>
            <label htmlFor="imp">Or bring back one you exported</label>
            <input id="imp" className="input mono" placeholder="Secret key (base58)" value={imp} onChange={(e) => setImp(e.target.value)} />
          </div>
          <button type="button" className="btn btn-ghost btn-sm" disabled={!imp} onClick={() => {
            try { importBurner(imp); setImp(""); setErr(""); } catch { setErr("That is not a valid secret key."); }
          }}>Import</button>
          {err && <p className="notice err" style={{ marginTop: 10 }}>{err}</p>}
        </>
      )}
    </div>
  );
}

type Job = { label: string; unit: string; q: Quote; state: string };

function FundIn({ recipient }: { recipient: string }) {
  const [amount, setAmount] = useState("0.25");
  const [gas, setGas] = useState("0.02");
  const [refund, setRefund] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (jobs.length === 0 || jobs.every((j) => ["SUCCESS", "REFUNDED", "FAILED"].includes(j.state))) return;
    const id = setInterval(async () => {
      const next = await Promise.all(jobs.map(async (j) => (j.q.depositAddress ? { ...j, state: await status(j.q.depositAddress) } : j)));
      setJobs(next);
    }, 8000);
    return () => clearInterval(id);
  }, [jobs]);

  const go = async () => {
    setBusy(true); setErr(""); setJobs([]);
    try {
      const out: Job[] = [];
      const a = Number(amount), g = Number(gas);
      if (a > 0) out.push({ label: "ZEC to trade with", unit: "ZEC on Solana", q: await quote("zcash-to-zec", toBase(a, 8), recipient, refund.trim()), state: "PENDING_DEPOSIT" });
      if (g > 0) out.push({ label: "Arrives as SOL, for network fees", unit: "SOL", q: await quote("zcash-to-sol", toBase(g, 8), recipient, refund.trim()), state: "PENDING_DEPOSIT" });
      setJobs(out);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  };

  return (
    <div className="panel">
      <h2>Fund from Zcash</h2>
      <p className="muted" style={{ marginTop: -6 }}>
        Send from a <b>shielded</b> address (Zashi, Zodl, Ywallet…) to the one-time addresses below. NEAR Intents delivers ZEC on Solana to the burner, and a little SOL for its fees.
      </p>
      <div className="row2">
        <div className="field">
          <label htmlFor="za">ZEC to trade with</label>
          <input id="za" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} />
        </div>
        <div className="field">
          <label htmlFor="zg">ZEC for fees, arrives as SOL</label>
          <input id="zg" className="input" inputMode="decimal" value={gas} onChange={(e) => setGas(e.target.value.replace(/[^\d.]/g, ""))} />
          <span className="hint">About 0.02 ZEC covers a launch and dozens of trades.</span>
        </div>
      </div>
      <div className="field">
        <label htmlFor="zr">Zcash refund address</label>
        <input id="zr" className="input mono" placeholder="t1… or u1…" value={refund} onChange={(e) => setRefund(e.target.value)} />
        <span className="hint">Only used if the swap cannot complete. A fresh transparent address keeps a refund from pointing at your main wallet.</span>
      </div>
      <button type="button" className="btn btn-fire" onClick={go} disabled={busy || !refund}>{busy ? "Getting addresses…" : "Get deposit addresses"}</button>
      {err && <p className="notice err" style={{ marginTop: 12 }}>{err}</p>}
      {jobs.map((j) => (
        <div key={j.q.depositAddress} style={{ marginTop: 18 }}>
          <div className="field" style={{ marginBottom: 8 }}>
            <label>Send exactly {j.q.amountIn} ZEC · {j.label}</label>
            <div className="addr">{j.q.depositAddress}</div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {j.q.depositAddress && <CopyChip value={j.q.depositAddress} />}
            <span className="dim" style={{ fontSize: 13 }}>You get about {Number(j.q.amountOut).toLocaleString("en-US", { maximumFractionDigits: 4 })} {j.unit} · about {Math.ceil((j.q.timeEstimate || 300) / 60)} min · {j.state.replace(/_/g, " ").toLowerCase()}</span>
          </div>
        </div>
      ))}
      {jobs.length > 0 && (
        <p className="notice" style={{ marginTop: 16 }}>
          {jobs[0].q.confidential ? "This swap settles confidentially on NEAR. " : "This swap settles publicly on NEAR. "}
          Your deposit and the burner's arrival are both public on their chains. Waiting a while before you trade makes them harder to pair.
        </p>
      )}
    </div>
  );
}

function CashOut({ bal, onDone }: { bal: { sol: number; zec: number } | null; onDone: () => void }) {
  const { signer } = useSigner();
  const [asset, setAsset] = useState<"zec" | "sol">("zec");
  const [amount, setAmount] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState<Quote | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => setQ(null), [asset, amount, to]);
  if (!signer) return null;

  const n = Number(amount);
  const getQuote = async () => {
    setBusy("quote"); setMsg(null);
    try {
      setQ(await quote(asset === "zec" ? "zec-to-zcash" : "sol-to-zcash", toBase(n, asset === "zec" ? 8 : 9), to.trim(), signer.publicKey.toBase58()));
    } catch (e) { setMsg({ kind: "err", text: e instanceof Error ? e.message : String(e) }); } finally { setBusy(""); }
  };
  const send = async () => {
    if (!q?.depositAddress) return;
    setBusy("send"); setMsg(null);
    try {
      await sendToDeposit(signer, asset, n, q.depositAddress);
      setMsg({ kind: "ok", text: `Sent. About ${q.amountOut} ZEC reaches your Zcash address in a few minutes.` });
      setQ(null); setAmount(""); onDone();
    } catch (e) { setMsg({ kind: "err", text: e instanceof Error ? e.message : String(e) }); } finally { setBusy(""); }
  };

  return (
    <div className="panel">
      <h2>Send it home to Zcash</h2>
      <div className="side-toggle" role="group" aria-label="Asset">
        <button type="button" className="buy" aria-pressed={asset === "zec"} onClick={() => setAsset("zec")}>ZEC{bal ? ` · ${nice(bal.zec)}` : ""}</button>
        <button type="button" className="buy" aria-pressed={asset === "sol"} onClick={() => setAsset("sol")}>SOL{bal ? ` · ${nice(bal.sol)}` : ""}</button>
      </div>
      <div className="field">
        <label htmlFor="co-a">Amount</label>
        <input id="co-a" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} />
        {bal && <button type="button" className="copy-btn" style={{ justifySelf: "start" }} onClick={() => setAmount(String(asset === "zec" ? bal.zec : Math.max(0, bal.sol - 0.003).toFixed(6)))}>Max</button>}
      </div>
      <div className="field">
        <label htmlFor="co-t">Your Zcash address</label>
        <input id="co-t" className="input mono" placeholder="t1… or u1…" value={to} onChange={(e) => setTo(e.target.value)} />
        <span className="hint">ZEC arrives transparent. Shield it in your wallet when it lands and the trail ends there.</span>
      </div>
      {q ? (
        <>
          <div className="lines" style={{ marginBottom: 14 }}>
            <div><span>You send</span><b>{q.amountIn} {asset.toUpperCase()}</b></div>
            <div><span>Arrives on Zcash</span><b>about {q.amountOut} ZEC</b></div>
            <div><span>Time</span><b>about {Math.ceil((q.timeEstimate || 300) / 60)} min</b></div>
          </div>
          <button type="button" className="btn btn-fire" style={{ width: "100%" }} onClick={send} disabled={busy !== ""}>{busy === "send" ? "Sending…" : "Send to Zcash"}</button>
        </>
      ) : (
        <button type="button" className="btn btn-fire" onClick={getQuote} disabled={!(n > 0) || !to || busy !== ""}>{busy === "quote" ? "Quoting…" : "Get quote"}</button>
      )}
      {msg && <p className={`notice ${msg.kind}`} style={{ marginTop: 12 }}>{msg.text}</p>}
    </div>
  );
}

export default function WalletManager() {
  const { signer } = useSigner();
  const [bal, setBal] = useState<{ sol: number; zec: number } | null>(null);
  const refresh = useCallback(async () => {
    if (!signer) return setBal(null);
    try { const b = await balances(signer.publicKey); setBal({ sol: b.sol, zec: b.zec }); } catch { /* keep */ }
  }, [signer]);
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 20_000);
    return () => clearInterval(id);
  }, [refresh]);

  return (
    <div className="two-col">
      <div style={{ display: "grid", gap: 18 }}>
        <Burner />
        {signer && (
          <div className="kpis" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 0 }}>
            <div className="kpi"><span>ZEC on Solana</span><b>{bal ? nice(bal.zec) : "—"}</b></div>
            <div className="kpi"><span>SOL for fees</span><b>{bal ? nice(bal.sol) : "—"}</b></div>
          </div>
        )}
        <CashOut bal={bal} onDone={refresh} />
      </div>
      {signer ? <FundIn recipient={signer.publicKey.toBase58()} /> : (
        <div className="panel"><h2>Fund from Zcash</h2><p className="muted" style={{ margin: 0 }}>Make a burner first, then fund it here from a shielded Zcash address.</p></div>
      )}
    </div>
  );
}
