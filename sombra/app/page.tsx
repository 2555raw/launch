import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import DotField from "@/components/DotField";
import CoinImg from "@/components/CoinImg";
import CopyChip from "@/components/CopyChip";
import { fetchCoins } from "@/lib/raydium-api";
import { usd, pct } from "@/lib/format";
import {
  BRAND, TICKER, TOKEN_MINT, GRADUATE_AT_ZEC, PLATFORM_FEE_PPM, CREATOR_FEE_PPM, RAYDIUM_FEE_PPM,
  LAUNCH_RENT_SOL, INTENTS_API, ASSET_ZEC_ZCASH,
} from "@/lib/config";
import type { Coin } from "@/lib/types";

export const revalidate = 30;

async function zecPrice(): Promise<number> {
  try {
    const r = await fetch(`${INTENTS_API}/tokens`, { next: { revalidate: 300 } });
    const t = (await r.json()) as { assetId: string; price: number }[];
    return t.find((x) => x.assetId === ASSET_ZEC_ZCASH)?.price ?? 0;
  } catch {
    return 0;
  }
}

async function coins(): Promise<Coin[]> {
  try {
    return await fetchCoins("marketCap", 60);
  } catch {
    return [];
  }
}

const I = {
  eye: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3 3.9M6.4 6.5A17 17 0 0 0 2.5 12S6 19 12 19a9.6 9.6 0 0 0 4.6-1.2"/><path d="M9.9 10a3 3 0 0 0 4.1 4.1"/></svg>,
  key: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L20 3m-3 3l3 3m-6 0l2 2"/></svg>,
  shield: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>,
  route: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/></svg>,
  off: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 14h4"/><path d="M4 20L20 4"/></svg>,
  curve: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 20c7 0 11-4 13-9s3-7 5-8"/><path d="M3 4v16h18"/></svg>,
};

export default async function Home() {
  const [list, zec] = await Promise.all([coins(), zecPrice()]);
  const totalMc = list.reduce((s, c) => s + c.marketCap, 0);
  const graduated = list.filter((c) => c.migrated).length;
  const hot = list.slice(0, 5);
  const marquee = list.slice(0, 16);
  const totalFee = PLATFORM_FEE_PPM + CREATOR_FEE_PPM + RAYDIUM_FEE_PPM;

  return (
    <>
      <div className="topbar">
        <div className="wrap">
          {TOKEN_MINT ? (
            <>
              <span><b>${TICKER}</b> is live</span>
              <CopyChip value={TOKEN_MINT} />
              <Link href={`/pad/coin/${TOKEN_MINT}`} className="muted">Trade →</Link>
            </>
          ) : (
            <span className="muted">No accounts. No analytics. No trackers. <b>${TICKER}</b> is coming.</span>
          )}
        </div>
      </div>
      <Nav />

      <main>
        <section className="hero">
          <DotField />
          <div className="wrap">
            <div>
              <span className="chip"><span className="dot" aria-hidden /> Live on Solana · coins that trade in ZEC</span>
              <h1>
                The private<br />launchpad paired<br />with <span className="fire">$ZEC.</span>
              </h1>
              <p className="lead">
                Launch your token, trade against Zcash, keep your wallet to yourself. Every coin on {BRAND} is paired with ZEC
                from its first block, and you trade from a burner funded by a shielded Zcash address, never from your own wallet.
              </p>
              <div className="ctas">
                <Link href="/pad/launch" className="btn btn-fire">Launch your token</Link>
                <Link href="/pad" className="btn btn-ghost">Trade against ZEC</Link>
              </div>
            </div>

            <div className="kiln" aria-label="Biggest coins right now">
              <div className="kiln-head">
                <b>Biggest right now</b>
                <span>progress to its own pool</span>
              </div>
              {hot.length === 0 && <p className="muted" style={{ margin: 0 }}>The first coins are about to be launched. Yours could be one.</p>}
              {hot.map((c) => (
                <Link key={c.mint} href={`/pad/coin/${c.mint}`} className="kiln-row">
                  <CoinImg src={c.imgUrl} symbol={c.symbol} />
                  <div className="meta">
                    <b>${c.symbol}</b>
                    <div className="heat"><i style={{ width: `${Math.max(3, c.finishingRate)}%` }} /></div>
                  </div>
                  <div className="mc">{usd(c.marketCap)}<br /><small className="dim">{c.migrated ? "own pool" : `${c.finishingRate.toFixed(0)}%`}</small></div>
                </Link>
              ))}
            </div>
          </div>

          <div className="wrap">
            <div className="stats">
              <div className="stat"><div className="k">{BRAND} coins</div><div className="v">{list.length}</div><div className="s">launched here</div></div>
              <div className="stat"><div className="k">Combined value</div><div className="v">{usd(totalMc)}</div><div className="s">market cap of {BRAND} coins</div></div>
              <div className="stat"><div className="k">Graduated</div><div className="v">{graduated}</div><div className="s">now in their own pool</div></div>
              <div className="stat"><div className="k">ZEC</div><div className="v">{zec ? `$${zec.toFixed(2)}` : "—"}</div><div className="s">what every coin trades in</div></div>
            </div>
          </div>
        </section>

        {marquee.length > 0 && (
          <div className="marquee" aria-label={`Coins on ${BRAND}`}>
            <div className="marquee-track">
              {[...marquee, ...marquee].map((c, i) => (
                <Link key={`${c.mint}-${i}`} href={`/pad/coin/${c.mint}`} className="marquee-item" tabIndex={i >= marquee.length ? -1 : 0}>
                  <CoinImg src={c.imgUrl} symbol={c.symbol} />
                  <b>${c.symbol}</b>
                  <span className="muted">{usd(c.marketCap)}</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        <section className="block" id="privacy">
          <div className="wrap">
            <span className="eyebrow">01 · Privacy</span>
            <h2 className="title">What we hide,<br />and what nobody can.</h2>
            <p className="sub">
              Solana is a public ledger, so no Solana app can be invisible. What {BRAND} does is cut the line between you and your trades.
              Here is exactly where that line breaks.
            </p>
            <table className="privacy-table">
              <thead><tr><th>Question someone could ask</th><th>Answer</th></tr></thead>
              <tbody>
                <tr><td>Which Zcash wallet paid for this?</td><td><span className="yes">Hidden</span>You send from a shielded address, so the sender is not on any chain. Only the amount reaching the one-time deposit address is seen.</td></tr>
                <tr><td>Is this burner your Phantom wallet?</td><td><span className="yes">Hidden</span>The burner is a fresh keypair made in your browser. Nothing links it to any wallet you already use, unless you fund it from one.</td></tr>
                <tr><td>Who is behind this IP?</td><td><span className="yes">Hidden</span>Every chain call goes through {BRAND}'s own RPC proxy, so RPC providers never see you. No cookies, no analytics, no accounts.</td></tr>
                <tr><td>What did the burner buy and sell?</td><td><span className="no">Public</span>Every trade on Solana is public. The burner's trades can be seen. They just do not point to you.</td></tr>
                <tr><td>Did that deposit and that payout go together?</td><td><span className="part">Guessable</span>A deposit and its payout land close in time with similar amounts. Round amounts and waiting before you trade make them harder to pair.</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="block" id="trip">
          <div className="wrap">
            <span className="eyebrow">02 · The round trip</span>
            <h2 className="title">Zcash in. Coins traded.<br />Zcash out.</h2>
            <p className="sub">Four steps, and your own wallet is in none of them.</p>
            <div className="flow">
              <div><small>01</small><b>Make a burner</b><p>A keypair made in your browser. It signs without pop-ups. Export its key any time, burn it when you are done.</p><div className="seen"><span className="yes">Unlinked</span></div></div>
              <div><small>02</small><b>Fund from Zcash</b><p>Send ZEC from a shielded address to a one-time address. NEAR Intents delivers it to the burner as ZEC on Solana, plus a little SOL for fees.</p><div className="seen"><span className="yes">Sender hidden</span></div></div>
              <div><small>03</small><b>Launch or trade</b><p>One signature launches a coin on Raydium LaunchLab, paired with ZEC from its first block. Buys and sells are one click.</p><div className="seen"><span className="no">Trades public</span></div></div>
              <div><small>04</small><b>Send it home</b><p>Sell, then send the ZEC back to any Zcash address. Shield it on arrival and the trail ends there.</p><div className="seen"><span className="yes">Ends shielded</span></div></div>
            </div>
          </div>
        </section>

        <section className="block" id="fees">
          <div className="wrap">
            <span className="eyebrow">03 · Fees</span>
            <h2 className="title">At most {pct(totalFee)} a trade,<br />taken on chain.</h2>
            <div className="fees">
              <div>
                <div className="fee-bar" aria-hidden>
                  <div style={{ flex: PLATFORM_FEE_PPM, background: "var(--ember)", color: "#120d02" }}>{pct(PLATFORM_FEE_PPM)}</div>
                  <div style={{ flex: CREATOR_FEE_PPM, background: "#8a6620" }}>{pct(CREATOR_FEE_PPM)}</div>
                  <div style={{ flex: RAYDIUM_FEE_PPM, background: "var(--bg-3)" }}>{pct(RAYDIUM_FEE_PPM)}</div>
                </div>
                <p className="fee-total"><b>{pct(totalFee)}</b>of every trade on the curve, in ZEC. Moving ZEC between Zcash and Solana adds no {BRAND} fee.</p>
              </div>
              <div className="fee-list">
                <div className="fee-row"><div className="p">{pct(PLATFORM_FEE_PPM)}</div><div><b>To {BRAND}</b><span>The platform fee, taken by LaunchLab on chain. Nothing is added on top.</span></div></div>
                <div className="fee-row"><div className="p">{pct(CREATOR_FEE_PPM)}</div><div><b>To the launcher</b><span>Paid to the wallet that launched the coin, which can be a burner too.</span></div></div>
                <div className="fee-row"><div className="p">{pct(RAYDIUM_FEE_PPM)}</div><div><b>To Raydium</b><span>LaunchLab's own trading fee, the same on every LaunchLab coin.</span></div></div>
              </div>
            </div>
          </div>
        </section>

        <section className="block" id="stages">
          <div className="wrap">
            <span className="eyebrow">04 · Stages</span>
            <h2 className="title">From first buy to its own pool.</h2>
            <p className="sub">Every coin starts on a bonding curve priced in ZEC. At {GRADUATE_AT_ZEC} ZEC raised it moves to its own Raydium pool, and it keeps trading here the same way.</p>
            <div className="curve-card">
              <svg viewBox="0 0 1000 300" role="img" aria-label="Bonding curve rising until graduation">
                <defs>
                  <linearGradient id="cv" x1="0" x2="1">
                    <stop offset="0" stopColor="#4a3a14" />
                    <stop offset=".7" stopColor="#f2b33d" />
                    <stop offset="1" stopColor="#ffe2a3" />
                  </linearGradient>
                  <linearGradient id="cvf" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="rgba(242,179,61,.25)" />
                    <stop offset="1" stopColor="rgba(242,179,61,0)" />
                  </linearGradient>
                </defs>
                {[60, 120, 180, 240].map((y) => <line key={y} x1="0" x2="1000" y1={y} y2={y} stroke="#1f2227" />)}
                <path d="M20 280 C 300 270, 520 230, 700 120 L 700 280 Z" fill="url(#cvf)" />
                <path d="M20 280 C 300 270, 520 230, 700 120" fill="none" stroke="url(#cv)" strokeWidth="4" strokeLinecap="round" />
                <path d="M700 120 C 780 90, 880 70, 980 40" fill="none" stroke="#eceae4" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
                <line x1="700" x2="700" y1="20" y2="290" stroke="#2d3138" strokeDasharray="4 6" />
                <circle cx="20" cy="280" r="7" fill="#f2b33d" />
                <circle cx="700" cy="120" r="9" fill="#ffe2a3" />
                <text x="34" y="262" fill="#a2a5ac" fontSize="15">launch</text>
                <text x="712" y="40" fill="#a2a5ac" fontSize="15">{GRADUATE_AT_ZEC} ZEC raised · own pool</text>
                <text x="360" y="228" fill="#6f737b" fontSize="15">bonding curve</text>
              </svg>
              <div className="curve-legend">
                <div><b>Launched in one signature</b><span>The coin and an optional first buy, in one go. About {LAUNCH_RENT_SOL} SOL of network rent, nothing else.</span></div>
                <div><b>On the curve</b><span>Every buy moves it up a curve priced in ZEC. 793.1M of the 1B supply is sold here.</span></div>
                <div><b>Its own pool</b><span>At {GRADUATE_AT_ZEC} ZEC it moves to a Raydium pool with its liquidity locked. Nobody can pull it.</span></div>
              </div>
            </div>
          </div>
        </section>

        <section className="block" id="built">
          <div className="wrap">
            <span className="eyebrow">05 · Built in</span>
            <h2 className="title">Everything a launchpad needs.<br />Nothing that watches you.</h2>
            <div className="grid6">
              <div className="cell"><div className="ico">{I.key}</div><h3>Burner wallet</h3><p>Lives in this browser, signs without pop-ups, exports its key, burns in one click. Make a new one for every coin if you like.</p></div>
              <div className="cell"><div className="ico">{I.route}</div><h3>Zcash in and out</h3><p>One-time deposit addresses through NEAR Intents, both ways. Confidential settlement when the operator turns it on.</p></div>
              <div className="cell"><div className="ico">{I.off}</div><h3>No accounts, no trackers</h3><p>No sign-up, no email, no cookies, no analytics scripts. The page loads no third-party code until you open the Terminal.</p></div>
              <div className="cell"><div className="ico">{I.eye}</div><h3>RPC behind a proxy</h3><p>Your browser talks only to {BRAND}. RPC providers see {BRAND}'s server, not you.</p></div>
              <div className="cell"><div className="ico">{I.shield}</div><h3>Quoted before you sign</h3><p>Every launch and trade is built in your browser and shown as a quote, with its minimum out, before anything is signed.</p></div>
              <div className="cell"><div className="ico">{I.curve}</div><h3>Paired with ZEC</h3><p>Every coin trades against ZEC from its first block, on Raydium LaunchLab, and graduates to a Raydium pool.</p></div>
            </div>
          </div>
        </section>

        <section className="final">
          <div className="wrap">
            <h2>Launch your token.<br />Keep your wallet to yourself.</h2>
            <p>The private launchpad paired with $ZEC. Fund a burner from a shielded Zcash address, launch in one signature, trade against Zcash. No account, nothing to install.</p>
            <div className="ctas">
              <Link href="/pad/launch" className="btn btn-fire">Launch a coin</Link>
              <Link href="/pad" className="btn btn-ghost">Open the app</Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
