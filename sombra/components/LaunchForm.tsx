"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSigner } from "./Providers";
import { planLaunch, type LaunchPlan } from "@/lib/launchlab";
import { GRADUATE_AT_ZEC, HAS_OWN_PLATFORM, LAUNCH_RENT_SOL } from "@/lib/config";
import { proxied } from "./CoinImg";

export default function LaunchForm({ hasPinata }: { hasPinata: boolean }) {
  const { signer, mode } = useSigner();
  const router = useRouter();
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [desc, setDesc] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [imgUrl, setImgUrl] = useState("");
  const [preview, setPreview] = useState("");
  const [website, setWebsite] = useState("");
  const [twitter, setTwitter] = useState("");
  const [telegram, setTelegram] = useState("");
  const [firstBuy, setFirstBuy] = useState("0");
  const [plan, setPlan] = useState<LaunchPlan | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (file) {
      const u = URL.createObjectURL(file);
      setPreview(u);
      return () => URL.revokeObjectURL(u);
    }
    setPreview(/^https:\/\//.test(imgUrl) ? proxied(imgUrl) : "");
  }, [file, imgUrl]);
  useEffect(() => setPlan(null), [name, symbol, desc, file, imgUrl, firstBuy, website, twitter, telegram]);

  const ok = name.trim().length > 0 && name.length <= 32 && /^[A-Za-z0-9]{1,10}$/.test(symbol) && (hasPinata ? !!file : /^https:\/\//.test(imgUrl));

  async function metadataUri(): Promise<string> {
    if (hasPinata && file) {
      const f = new FormData();
      f.append("image", file);
      f.append("name", name.trim());
      f.append("symbol", symbol.toUpperCase());
      f.append("description", desc.trim());
      f.append("website", website.trim());
      f.append("twitter", twitter.trim());
      f.append("telegram", telegram.trim());
      const r = await fetch("/api/upload", { method: "POST", body: f });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Upload failed");
      return j.uri;
    }
    const q = new URLSearchParams({ n: name.trim(), s: symbol.toUpperCase(), i: imgUrl.trim() });
    if (desc.trim()) q.set("d", desc.trim().slice(0, 80));
    let uri = `${window.location.origin}/api/meta?${q}`;
    if (uri.length > 200) {
      q.delete("d");
      uri = `${window.location.origin}/api/meta?${q}`;
    }
    if (uri.length > 200) throw new Error("The image URL is too long for on-chain metadata (200 characters in all). Use a shorter link.");
    return uri;
  }

  const build = async () => {
    if (!signer) return;
    setBusy("build"); setErr("");
    try {
      const uri = await metadataUri();
      setPlan(await planLaunch(signer, { name: name.trim(), symbol: symbol.toUpperCase(), uri, firstBuyZec: Number(firstBuy) || 0 }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally { setBusy(""); }
  };

  const sign = async () => {
    if (!plan) return;
    setBusy("sign"); setErr("");
    try {
      await plan.execute();
      router.push(`/pad/coin/${plan.mint}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy("");
    }
  };

  const sym = symbol || "SYMBOL";
  return (
    <div className="lp">
      <div className="lp-main">
        <section className="lp-card">
          <div className="lp-h"><h2>1 · Paired with</h2><span>Every {"Zelly"} coin trades against ZEC from its first block</span></div>
          <div className="pair-row on">
            <img src="/zec.png" alt="" width={36} height={36} />
            <div><b>Zcash</b><small>ZEC on Solana · bridged through NEAR Intents</small></div>
            <span className="pair-tag">Selected</span>
          </div>
          <div className="pair-row off" aria-disabled>
            <img src="/sol.png" alt="" width={36} height={36} />
            <div><b>Solana</b><small>Not offered: SOL pairs are everywhere else</small></div>
          </div>
        </section>

        <section className="lp-card">
          <div className="lp-h"><h2>2 · Token details</h2></div>
          <div className="lp-details">
            {hasPinata ? (
              <label className="lp-img" htmlFor="img">
                {preview ? <img src={preview} alt="" /> : <span>Upload image<small>Square · up to 4 MB</small></span>}
                <input id="img" className="sr-only" type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </label>
            ) : (
              <div className="lp-img">{preview ? <img src={preview} alt="" /> : <span>Image<small>paste a link</small></span>}</div>
            )}
            <div className="lp-fields">
              <div className="row2">
                <div className="field">
                  <label htmlFor="n">Name <em>{name.length}/32</em></label>
                  <input id="n" className="input" maxLength={32} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Night Owl" />
                </div>
                <div className="field">
                  <label htmlFor="s">Ticker</label>
                  <input id="s" className="input mono" maxLength={10} value={symbol} onChange={(e) => setSymbol(e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase())} placeholder="OWL" />
                </div>
              </div>
              <div className="field">
                <label htmlFor="d">Description <em>{desc.length}/{hasPinata ? 500 : 80}</em></label>
                <textarea id="d" className="textarea" maxLength={hasPinata ? 500 : 80} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What is it about?" />
              </div>
              {!hasPinata && (
                <div className="field">
                  <label htmlFor="iu">Picture URL</label>
                  <input id="iu" className="input" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} placeholder="https://…/coin.png" />
                  <span className="hint">A short https link to a square image. The description is kept to 80 characters because it lives inside the metadata link.</span>
                </div>
              )}
            </div>
          </div>
          {hasPinata && (
            <div className="row3">
              <div className="field"><label htmlFor="x">X <em>Optional</em></label><input id="x" className="input" value={twitter} onChange={(e) => setTwitter(e.target.value)} placeholder="https://x.com/…" /></div>
              <div className="field"><label htmlFor="t">Telegram <em>Optional</em></label><input id="t" className="input" value={telegram} onChange={(e) => setTelegram(e.target.value)} placeholder="https://t.me/…" /></div>
              <div className="field"><label htmlFor="w">Website <em>Optional</em></label><input id="w" className="input" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://…" /></div>
            </div>
          )}
        </section>

        <section className="lp-card">
          <div className="lp-h"><h2>3 · Initial buy <small>(optional)</small></h2><span>Runs in the same transaction as the launch, so nobody can buy before you</span></div>
          <div className="field">
            <label htmlFor="fb">Pay ZEC</label>
            <input id="fb" className="input lp-big" inputMode="decimal" value={firstBuy} onChange={(e) => setFirstBuy(e.target.value.replace(/[^\d.]/g, ""))} />
          </div>
          <p className="hint">No ZEC on your burner yet? Fund it from a shielded Zcash address on the <Link href="/pad/wallet">wallet page</Link>.</p>
        </section>
      </div>

      <aside className="lp-card lp-side">
        <h2>Launch preview</h2>
        <div className="lp-coin">
          {preview ? <img src={preview} alt="" /> : <span>?</span>}
          <div><b>{name || "Untitled"}</b><small className="mono">${sym} / ZEC</small></div>
        </div>
        <div className="lp-grid">
          <div><small>Total supply</small><b>1B</b></div>
          <div><small>Own pool at</small><b>{GRADUATE_AT_ZEC} ZEC</b></div>
          <div><small>Network rent</small><b>~{LAUNCH_RENT_SOL} SOL</b></div>
          <div><small>First buy</small><b>{Number(firstBuy) > 0 ? `${firstBuy} ZEC` : "none"}</b></div>
          {plan && <div><small>Coin address</small><b className="mono" style={{ fontSize: 12 }}>{plan.mint.slice(0, 6)}…{plan.mint.slice(-6)}</b></div>}
          {plan?.firstBuyTokens != null && <div><small>You get about</small><b>{plan.firstBuyTokens.toLocaleString("en-US", { maximumFractionDigits: 0 })}</b></div>}
        </div>
        <ul className="lp-rules">
          <li>793.1M of the 1B supply is sold on a bonding curve priced in ZEC. No team allocation.</li>
          <li>At {GRADUATE_AT_ZEC} ZEC raised it moves to its own Raydium pool, with the liquidity locked.</li>
          <li>The launcher earns 0.5% of every trade on the curve, paid to {mode === "burner" ? "this burner" : "your wallet"}.</li>
          <li>Built in your browser and shown here before anything is signed.</li>
        </ul>
        {!HAS_OWN_PLATFORM && (
          <p className="notice" style={{ marginBottom: 14 }}>Preview mode: this site has no platform of its own yet, so coins launch on Raydium's default LaunchLab platform.</p>
        )}
        {!signer ? (
          mode === "burner"
            ? <Link href="/pad/wallet" className="lp-go">Connect wallet <span aria-hidden>↗</span></Link>
            : <p className="notice">Connect a wallet with the button at the top.</p>
        ) : plan ? (
          <button type="button" className="lp-go" onClick={sign} disabled={busy !== ""}>
            {busy === "sign" ? "Launching…" : plan.txCount > 1 ? `Sign ${plan.txCount} transactions` : "Sign and launch"}
          </button>
        ) : (
          <button type="button" className="lp-go" onClick={build} disabled={!ok || busy !== ""}>
            {busy === "build" ? "Building…" : "Review launch"}
          </button>
        )}
        {err && <p className="notice err" style={{ marginTop: 12 }}>{err}</p>}
      </aside>
    </div>
  );
}
