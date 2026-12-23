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
      router.push(`/app/coin/${plan.mint}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy("");
    }
  };

  return (
    <div className="two-col">
      <div className="panel">
        <div className="row2">
          <div className="field">
            <label htmlFor="n">Name</label>
            <input id="n" className="input" maxLength={32} value={name} onChange={(e) => setName(e.target.value)} placeholder="Night Owl" />
          </div>
          <div className="field">
            <label htmlFor="s">Ticker</label>
            <input id="s" className="input mono" maxLength={10} value={symbol} onChange={(e) => setSymbol(e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase())} placeholder="OWL" />
          </div>
        </div>
        <div className="field">
          <label htmlFor="d">Description</label>
          <textarea id="d" className="textarea" maxLength={hasPinata ? 500 : 80} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What is it about?" />
          {!hasPinata && <span className="hint">Up to 80 characters: it is stored inside the metadata link itself.</span>}
        </div>

        {hasPinata ? (
          <div className="field">
            <label htmlFor="img">Picture</label>
            <label className="drop" htmlFor="img">
              {preview ? <img src={preview} alt="" /> : <div className="coin-img lg coin-fallback">+</div>}
              <span className="muted">{file ? file.name : "PNG, JPG, GIF or WEBP, up to 4 MB. Stored on IPFS."}</span>
            </label>
            <input id="img" className="sr-only" type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </div>
        ) : (
          <div className="field">
            <label htmlFor="iu">Picture URL</label>
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              {preview ? <img src={preview} alt="" className="coin-img lg" /> : <div className="coin-img lg coin-fallback">?</div>}
              <input id="iu" className="input" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} placeholder="https://…/coin.png" />
            </div>
            <span className="hint">A short https link to a square image.</span>
          </div>
        )}

        {hasPinata && (
          <div className="row3">
            <div className="field"><label htmlFor="w">Website</label><input id="w" className="input" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" /></div>
            <div className="field"><label htmlFor="x">X</label><input id="x" className="input" value={twitter} onChange={(e) => setTwitter(e.target.value)} placeholder="https://x.com/…" /></div>
            <div className="field"><label htmlFor="t">Telegram</label><input id="t" className="input" value={telegram} onChange={(e) => setTelegram(e.target.value)} placeholder="https://t.me/…" /></div>
          </div>
        )}

        <div className="field">
          <label htmlFor="fb">First buy (ZEC, optional)</label>
          <input id="fb" className="input" inputMode="decimal" value={firstBuy} onChange={(e) => setFirstBuy(e.target.value.replace(/[^\d.]/g, ""))} />
          <span className="hint">Bought in the same transaction as the launch, so nobody can buy before you.</span>
        </div>
      </div>

      <div className="panel" style={{ position: "sticky", top: 88 }}>
        <h2>What you sign</h2>
        <div className="lines" style={{ marginBottom: 16 }}>
          <div><span>Supply</span><b>1,000,000,000</b></div>
          <div><span>Sold on the curve</span><b>793,100,000</b></div>
          <div><span>Paired with</span><b>ZEC</b></div>
          <div><span>Own pool at</span><b>{GRADUATE_AT_ZEC} ZEC raised</b></div>
          <div><span>Network rent</span><b>about {LAUNCH_RENT_SOL} SOL</b></div>
          <div><span>First buy</span><b>{Number(firstBuy) > 0 ? `${firstBuy} ZEC` : "none"}</b></div>
          <div><span>Launcher</span><b>{mode === "burner" ? "Burner wallet" : "Your wallet"}</b></div>
          {plan && <div><span>Coin address</span><b className="mono" style={{ fontSize: 12 }}>{plan.mint.slice(0, 6)}…{plan.mint.slice(-6)}</b></div>}
          {plan?.firstBuyTokens != null && <div><span>You get about</span><b>{plan.firstBuyTokens.toLocaleString("en-US", { maximumFractionDigits: 0 })}</b></div>}
        </div>
        {!HAS_OWN_PLATFORM && (
          <p className="notice" style={{ marginBottom: 14 }}>Preview mode: this site has no platform of its own yet, so coins launch on Raydium's default LaunchLab platform.</p>
        )}
        {!signer ? (
          mode === "burner"
            ? <Link href="/app/wallet" className="btn btn-fire" style={{ width: "100%" }}>Make a burner first</Link>
            : <p className="notice">Connect a wallet with the button at the top.</p>
        ) : plan ? (
          <button type="button" className="btn btn-fire" style={{ width: "100%" }} onClick={sign} disabled={busy !== ""}>
            {busy === "sign" ? "Launching…" : plan.txCount > 1 ? `Sign ${plan.txCount} transactions` : "Sign and launch"}
          </button>
        ) : (
          <button type="button" className="btn btn-fire" style={{ width: "100%" }} onClick={build} disabled={!ok || busy !== ""}>
            {busy === "build" ? "Building…" : "Review launch"}
          </button>
        )}
        {err && <p className="notice err" style={{ marginTop: 12 }}>{err}</p>}
      </div>
    </div>
  );
}
