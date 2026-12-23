import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CoinImg from "@/components/CoinImg";
import CopyChip from "@/components/CopyChip";
import TradePanel from "@/components/TradePanel";
import PriceChart from "@/components/PriceChart";
import { fetchCoin } from "@/lib/raydium-api";
import { ago, usd } from "@/lib/format";
import { GRADUATE_AT_ZEC } from "@/lib/config";

type P = { params: Promise<{ mint: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { mint } = await params;
  const c = await fetchCoin(mint).catch(() => null);
  return { title: c ? `$${c.symbol} · ${c.name}` : "Coin" };
}

export default async function CoinPage({ params }: P) {
  const { mint } = await params;
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)) notFound();
  const c = await fetchCoin(mint).catch(() => null);
  if (!c) notFound();

  return (
    <>
      <div className="coin-hero">
        <CoinImg src={c.imgUrl} symbol={c.symbol} size="lg" />
        <div>
          <h1>${c.symbol}</h1>
          <div className="muted">{c.name} · launched {ago(c.createAt)} ago</div>
          <div className="links">
            <CopyChip value={c.mint} />
            <a className="copy-btn" href={`https://solscan.io/token/${c.mint}`} target="_blank" rel="noreferrer noopener">Solscan</a>
            {c.website && <a className="copy-btn" href={c.website} target="_blank" rel="noreferrer noopener nofollow">Website</a>}
            {c.twitter && <a className="copy-btn" href={c.twitter} target="_blank" rel="noreferrer noopener nofollow">X</a>}
            {c.telegram && <a className="copy-btn" href={c.telegram} target="_blank" rel="noreferrer noopener nofollow">Telegram</a>}
          </div>
        </div>
      </div>

      <div className="kpis">
        <div className="kpi"><span>Market cap</span><b>{usd(c.marketCap)}</b></div>
        <div className="kpi"><span>Volume</span><b>{usd(c.volumeU)}</b></div>
        <div className="kpi"><span>To its own pool</span><b>{c.finishingRate.toFixed(1)}%</b></div>
        <div className="kpi"><span>Stage</span><b>{c.migrated ? "Own pool" : "On the curve"}</b></div>
      </div>

      <div className="two-col">
        <div style={{ display: "grid", gap: 18 }}>
          <div className="panel">
            <PriceChart poolId={c.poolId} symbol={c.symbol} />
          </div>
          <div className="panel">
            <h2>About</h2>
            <p className="muted" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{c.description || "No description."}</p>
            <div className="heat" style={{ marginTop: 18 }}><i style={{ width: `${Math.max(2, c.finishingRate)}%` }} /></div>
            <p className="dim" style={{ fontSize: 13, marginBottom: 0 }}>
              {c.migrated ? "Graduated: it trades in its own Raydium pool." : `It moves to its own Raydium pool at ${GRADUATE_AT_ZEC} ZEC raised.`}
            </p>
          </div>
        </div>
        <TradePanel mint={c.mint} symbol={c.symbol} migrated={c.migrated} />
      </div>
    </>
  );
}
