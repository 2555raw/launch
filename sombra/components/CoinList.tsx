"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CoinImg from "./CoinImg";
import { ago, short, usd } from "@/lib/format";
import type { Coin } from "@/lib/types";

const SORTS = [
  { id: "lastTrade", label: "Trading now" },
  { id: "marketCap", label: "Market cap" },
  { id: "new", label: "New" },
] as const;

export default function CoinList() {
  const [sort, setSort] = useState<(typeof SORTS)[number]["id"]>("lastTrade");
  const [coins, setCoins] = useState<Coin[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch(`/api/coins?sort=${sort}`);
        const j = await r.json();
        if (alive) { setCoins(j.coins ?? []); setError(!r.ok); }
      } catch {
        if (alive) setError(true);
      }
    };
    setCoins(null);
    load();
    const t = setInterval(load, 20_000);
    return () => { alive = false; clearInterval(t); };
  }, [sort]);

  return (
    <>
      <div className="tabs" role="group" aria-label="Sort coins" style={{ marginBottom: 20 }}>
        {SORTS.map((s) => (
          <button key={s.id} type="button" aria-pressed={sort === s.id} onClick={() => setSort(s.id)}>{s.label}</button>
        ))}
      </div>
      {coins === null && <div className="coins">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton" />)}</div>}
      {coins && coins.length === 0 && (
        <div className="empty">
          <img className="friend lg" src={error ? "/friend-red.png" : "/friend-yellow.png"} alt="" width={96} height={96} />
          <h3>{error ? "Coins could not be loaded" : "No coins yet"}</h3>
          <p>{error ? "Raydium's API did not answer. Try again in a moment." : "Be the first to launch one."}</p>
          {!error && <Link href="/pad/launch" className="btn btn-fire" style={{ marginTop: 12 }}>Launch a coin</Link>}
        </div>
      )}
      {coins && coins.length > 0 && (
        <div className="coins">
          {coins.map((c) => (
            <Link key={c.mint} href={`/pad/coin/${c.mint}`} className="coin-card">
              <div className="top">
                <CoinImg src={c.imgUrl} symbol={c.symbol} />
                <div style={{ minWidth: 0 }}>
                  <b>${c.symbol}</b>
                  <small>{c.name} · {ago(c.createAt)} ago</small>
                </div>
                {c.migrated && <span className="badge" style={{ marginLeft: "auto" }}>Own pool</span>}
              </div>
              <p className="desc">{c.description || `Launched by ${short(c.creator)}.`}</p>
              <div>
                <div className="row"><span>Market cap</span><b>{usd(c.marketCap)}</b></div>
                <div className="heat"><i style={{ width: `${Math.max(2, c.finishingRate)}%` }} /></div>
                <div className="row" style={{ marginTop: 6 }}><span>To its own pool</span><span>{c.finishingRate.toFixed(1)}%</span></div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
