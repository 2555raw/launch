"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TICKER, TOKEN_MINT } from "@/lib/config";

type P = { usd: number; change: number } | null;

function Px({ icon, sym, p }: { icon: string; sym: string; p: P }) {
  const up = (p?.change ?? 0) >= 0;
  return (
    <span className="sb-px">
      <img src={icon} alt="" width={16} height={16} />
      <b>{sym}</b>
      <span>{p ? `$${p.usd.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}` : "—"}</span>
      {p && <span className={up ? "up" : "down"}>{up ? "▲" : "▼"} {Math.abs(p.change).toFixed(2)}%</span>}
    </span>
  );
}

export default function StatusBar() {
  const [px, setPx] = useState<{ zec: P; sol: P }>({ zec: null, sol: null });
  const [ok, setOk] = useState(true);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch("/api/prices");
        const j = await r.json();
        if (alive) { setPx(j); setOk(r.ok); }
      } catch {
        if (alive) setOk(false);
      }
    };
    load();
    const t = setInterval(load, 60_000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return (
    <div className="statusbar" role="contentinfo" aria-label="Prices and links">
      <div className="sb-left">
        <Px icon="/zec.png" sym="ZEC" p={px.zec} />
        <Px icon="/sol.png" sym="SOL" p={px.sol} />
      </div>
      <div className="sb-right">
        <span className={`sb-live${ok ? "" : " off"}`}><i />{ok ? "Live" : "Offline"}</span>
        <a href={TOKEN_MINT ? `https://pump.fun/coin/${TOKEN_MINT}` : "https://pump.fun"} target="_blank" rel="noreferrer noopener" title={TOKEN_MINT ? `$${TICKER} on pump.fun` : "pump.fun"} className="sb-ray">
          <img src="/pumpfun.png" alt="pump.fun" width={18} height={18} />
        </a>
        <Link href="/pad/docs#what-is-hidden">Privacy</Link>
        <Link href="/pad/docs#fees">Fees</Link>
        <Link href="/pad/docs">Docs</Link>
      </div>
    </div>
  );
}
