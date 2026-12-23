import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import CoinImg from "@/components/CoinImg";
import CaChip from "@/components/CaChip";
import { fetchCoins } from "@/lib/raydium-api";
import { usd, pct, ago } from "@/lib/format";
import {
  BRAND, X_HANDLE, GRADUATE_AT_ZEC, PLATFORM_FEE_PPM, CREATOR_FEE_PPM, RAYDIUM_FEE_PPM,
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

function Friend({ c, size, style }: { c: string; size: number; style: React.CSSProperties }) {
  return <img className="floaty" src={c === "zelly" ? "/logo.png" : `/friend-${c}.png`} alt="" width={size} height={size} style={style} aria-hidden />;
}

export default async function Home() {
  const [list, zec] = await Promise.all([coins(), zecPrice()]);
  const totalMc = list.reduce((s, c) => s + c.marketCap, 0);
  const graduated = list.filter((c) => c.migrated).length;
  const board = list.slice(0, 11);
  const live = [...list].sort((a, b) => b.createAt - a.createAt).slice(0, 6);
  const marquee = list.slice(0, 24);
  const totalFee = PLATFORM_FEE_PPM + CREATOR_FEE_PPM + RAYDIUM_FEE_PPM;

  return (
    <>
      <Nav />

      <main>
        <section className="sky-hero">
          <div className="sky-bg" style={{ backgroundImage: "url(/sky-1.webp)" }} aria-hidden />
          <Friend c="zelly" size={84} style={{ top: 34, left: "49%" }} />
          <Friend c="pink" size={50} style={{ top: 330, left: "1.2%" }} />
          <Friend c="green" size={46} style={{ bottom: 70, right: "5%" }} />
          <div className="shell sky-hero-in">
            <div className="sky-copy">
              <a className="glass-chip" href={`https://x.com/${X_HANDLE}`} target="_blank" rel="noreferrer noopener">
                Follow @{X_HANDLE} for new launches
              </a>
              <h1>The private launchpad<br />paired with $ZEC.</h1>
              <p>
                Launch your token, trade against Zcash, keep your wallet to yourself. Every coin on {BRAND} is paired with ZEC
                from its first block, and you trade from a burner funded by a shielded Zcash address, never from your own wallet.
              </p>
              <div className="ctas">
                <Link href="/pad/launch" className="b-solid">Launch a token <span aria-hidden>→</span></Link>
                <Link href="/pad" className="b-glass">Browse coins</Link>
              </div>
              <div className="hero-ca"><CaChip variant="glass" /></div>
              <div className="mini-stats">
                <div><b>~{LAUNCH_RENT_SOL} SOL</b><span>to launch</span></div>
                <div><b>{GRADUATE_AT_ZEC} ZEC</b><span>to its own pool</span></div>
                <div><b>No account</b><span>burner in your browser</span></div>
              </div>
            </div>

            <div className="board" aria-label="Biggest coins right now">
              <div className="board-head"><b>Biggest on {BRAND} right now</b><Link href="/pad">All →</Link></div>
              {board.length === 0 && (
                <div className="board-empty">
                  <img src="/friend-yellow.png" alt="" width={56} height={56} />
                  <p>The first coins are about to be launched. Yours could be one.</p>
                </div>
              )}
              {board.map((c) => (
                <Link key={c.mint} href={`/pad/coin/${c.mint}`} className="board-row">
                  <CoinImg src={c.imgUrl} symbol={c.symbol} />
                  <div className="meta"><b>{c.name}</b><small>${c.symbol} · {ago(c.createAt)} ago</small></div>
                  <div className="num"><b>{usd(c.marketCap)}</b><small className={c.migrated ? "up" : ""}>{c.migrated ? "own pool" : `${c.finishingRate.toFixed(0)}% to pool`}</small></div>
                </Link>
              ))}
            </div>
          </div>

          <div className="shell sky-ticker">
            <span>{BRAND} coins <b>{list.length}</b></span>
            <span>Combined value <b>{usd(totalMc)}</b></span>
            <span>Graduated <b>{graduated}</b></span>
            <span>ZEC <b>{zec ? `$${zec.toFixed(2)}` : "—"}</b></span>
            <span>Fee <b>max {pct(totalFee)}</b></span>
          </div>
        </section>

        <section className="sec">
          <div className="shell">
            <div className="sec-head">
              <h2>Live launches</h2>
              <div className="sec-side"><p>Every coin is paired with ZEC from its first block, verifiable on chain.</p><Link href="/pad" className="b-line">All coins</Link></div>
            </div>
            <div className="live-grid">
              {live.length === 0 && [0, 1, 2].map((i) => <div key={i} className="live-card ghost"><span /><span /><span /></div>)}
              {live.map((c) => (
                <Link key={c.mint} href={`/pad/coin/${c.mint}`} className="live-card">
                  <div className="top"><CoinImg src={c.imgUrl} symbol={c.symbol} /><div><b>${c.symbol}</b><small>{c.name}</small></div><span className="ago">{ago(c.createAt)}</span></div>
                  <div className="row"><span>Market cap</span><b>{usd(c.marketCap)}</b></div>
                  <div className="heat"><i style={{ width: `${Math.max(3, Math.min(100, c.finishingRate))}%` }} /></div>
                  <div className="row"><span>To its own pool</span><span>{c.migrated ? "done" : `${c.finishingRate.toFixed(1)}%`}</span></div>
                </Link>
              ))}
            </div>

            <div className="how3">
              <div><img src="/friend-pink.png" alt="" width={44} height={44} /><b>Make a burner, fund it from Zcash</b><p>A keypair made in your browser. Send ZEC from a shielded address and NEAR Intents delivers it as ZEC on Solana, plus a little SOL for fees.</p></div>
              <div><img src="/friend-purple.png" alt="" width={44} height={44} /><b>Name it, launch it</b><p>Name, ticker, image. One signature launches the coin on Raydium LaunchLab, paired with ZEC, with an optional first buy in the same transaction.</p></div>
              <div><img src="/friend-green.png" alt="" width={44} height={44} /><b>Curve, then its own pool</b><p>Every buy moves it up a curve priced in ZEC. At {GRADUATE_AT_ZEC} ZEC raised it graduates to a Raydium pool with its liquidity locked.</p></div>
            </div>
            <div className="center"><Link href="/pad/launch" className="b-dark">Launch a token <span aria-hidden>→</span></Link></div>
          </div>
        </section>

        {marquee.length > 0 && (
          <div className="ticker-rows" aria-label={`Coins on ${BRAND}`}>
            {[0, 1].map((r) => (
              <div key={r} className={`marquee-track${r ? " rev" : ""}`}>
                {[...marquee, ...marquee].map((c, i) => (
                  <Link key={`${r}-${c.mint}-${i}`} href={`/pad/coin/${c.mint}`} className="tick" tabIndex={-1}>
                    <CoinImg src={c.imgUrl} symbol={c.symbol} />
                    <b>${c.symbol}</b><span>{usd(c.marketCap)}</span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        )}

        <section className="band" id="privacy">
          <div className="sky-bg" style={{ backgroundImage: "url(/sky-2.webp)" }} aria-hidden />
          <Friend c="purple" size={70} style={{ top: 60, left: "6%" }} />
          <Friend c="red" size={58} style={{ bottom: 70, right: "5%" }} />
          <Friend c="blue" size={44} style={{ top: 110, right: "8%" }} />
          <div className="shell">
            <div className="float-card wide">
              <h2>What we hide,<br />and what nobody can.</h2>
              <div className="mini-stats dark">
                <div><b>0</b><span>accounts or emails</span></div>
                <div><b>0</b><span>trackers or cookies</span></div>
                <div><b>1</b><span>proxy between you and the chain</span></div>
              </div>
              <p className="muted">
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
          </div>
        </section>

        <section className="sec" id="trip">
          <div className="shell">
            <div className="sec-head">
              <h2>Zcash in. Coins traded. Zcash out.</h2>
              <div className="sec-side"><p>Four steps, and your own wallet is in none of them.</p></div>
            </div>
            <div className="trip4">
              <div><img src="/friend-pink.png" alt="" width={48} height={48} /><b>Make a burner</b><p>A keypair made in your browser. It signs without pop-ups. Export its key any time, burn it when you are done.</p><span className="yes">Unlinked</span></div>
              <div><img src="/friend-purple.png" alt="" width={48} height={48} /><b>Fund from Zcash</b><p>Send ZEC from a shielded address to a one-time address. NEAR Intents delivers it to the burner as ZEC on Solana, plus a little SOL for fees.</p><span className="yes">Sender hidden</span></div>
              <div><img src="/friend-green.png" alt="" width={48} height={48} /><b>Launch or trade</b><p>One signature launches a coin on Raydium LaunchLab, paired with ZEC from its first block. Buys and sells are one click.</p><span className="no">Trades public</span></div>
              <div><img src="/friend-orange.png" alt="" width={48} height={48} /><b>Send it home</b><p>Sell, then send the ZEC back to any Zcash address. Shield it on arrival and the trail ends there.</p><span className="yes">Ends shielded</span></div>
            </div>
          </div>
        </section>

        <section className="band" id="built">
          <div className="sky-bg" style={{ backgroundImage: "url(/sky-3.webp)" }} aria-hidden />
          <div className="shell">
            <h2 className="band-title">Everything a launchpad needs.<br />Nothing that watches you.</h2>
            <div className="band-grid">
              <div><img src="/friend-yellow.png" alt="" width={48} height={48} /><div><b>Burner wallet</b><p>Lives in this browser, signs without pop-ups, exports its key, burns in one click.</p></div></div>
              <div><img src="/friend-pink.png" alt="" width={48} height={48} /><div><b>Zcash in and out</b><p>One-time deposit addresses through NEAR Intents, both ways.</p></div></div>
              <div><img src="/friend-purple.png" alt="" width={48} height={48} /><div><b>No accounts, no trackers</b><p>No sign-up, no email, no cookies, no analytics scripts.</p></div></div>
              <div><img src="/friend-green.png" alt="" width={48} height={48} /><div><b>RPC behind a proxy</b><p>Your browser talks only to {BRAND}. RPC providers see {BRAND}'s server, not you.</p></div></div>
              <div><img src="/friend-red.png" alt="" width={48} height={48} /><div><b>Quoted before you sign</b><p>Every launch and trade is shown as a quote, with its minimum out, before anything is signed.</p></div></div>
              <div><img src="/friend-blue.png" alt="" width={48} height={48} /><div><b>Paired with ZEC</b><p>Trades against ZEC from its first block and graduates to a Raydium pool.</p></div></div>
            </div>
          </div>
        </section>

        <section className="sec" id="fees">
          <div className="shell">
            <div className="sec-head">
              <h2>At most {pct(totalFee)} a trade, taken on chain.</h2>
              <div className="sec-side"><p>Moving ZEC between Zcash and Solana adds no {BRAND} fee.</p></div>
            </div>
            <div className="fee-cards">
              <div className="fee-card"><img src="/friend-orange.png" alt="" width={40} height={40} /><b>{pct(PLATFORM_FEE_PPM)}</b><span>To {BRAND}</span><p>The platform fee, taken by LaunchLab on chain. Nothing is added on top.</p></div>
              <div className="fee-card"><img src="/friend-yellow.png" alt="" width={40} height={40} /><b>{pct(CREATOR_FEE_PPM)}</b><span>To the launcher</span><p>Paid to the wallet that launched the coin, which can be a burner too.</p></div>
              <div className="fee-card"><img src="/friend-blue.png" alt="" width={40} height={40} /><b>{pct(RAYDIUM_FEE_PPM)}</b><span>To Raydium</span><p>LaunchLab's own trading fee, the same on every LaunchLab coin.</p></div>
            </div>
            <div className="fee-bar" aria-hidden>
              <div style={{ flex: PLATFORM_FEE_PPM, background: "var(--ember)", color: "#fff" }}>{pct(PLATFORM_FEE_PPM)}</div>
              <div style={{ flex: CREATOR_FEE_PPM, background: "#ffb22e" }}>{pct(CREATOR_FEE_PPM)}</div>
              <div style={{ flex: RAYDIUM_FEE_PPM, background: "var(--bg-3)" }}>{pct(RAYDIUM_FEE_PPM)}</div>
            </div>
          </div>
        </section>

        <section className="sec tight" id="stages">
          <div className="shell">
            <div className="split">
              <div className="split-copy">
                <h2>From first buy<br />to its own pool.</h2>
                <p>Every coin starts on a bonding curve priced in ZEC. At {GRADUATE_AT_ZEC} ZEC raised it moves to its own Raydium pool, and it keeps trading here the same way.</p>
                <ul>
                  <li><b>Launched in one signature.</b> The coin and an optional first buy, in one go. About {LAUNCH_RENT_SOL} SOL of network rent, nothing else.</li>
                  <li><b>On the curve.</b> Every buy moves it up a curve priced in ZEC. 793.1M of the 1B supply is sold here.</li>
                  <li><b>Its own pool.</b> At {GRADUATE_AT_ZEC} ZEC it moves to a Raydium pool with its liquidity locked. Nobody can pull it.</li>
                </ul>
                <div className="ctas"><Link href="/pad/launch" className="b-dark">Launch a token</Link><Link href="/pad/docs" className="b-line">How it works</Link></div>
              </div>
              <div className="split-art">
                <div className="sky-bg" style={{ backgroundImage: "url(/sky-1.webp)" }} aria-hidden />
                <div className="curve-card">
                  <svg viewBox="0 0 1000 300" role="img" aria-label="Bonding curve rising until graduation">
                    <defs>
                      <linearGradient id="cv" x1="0" x2="1"><stop offset="0" stopColor="#9fd3ff" /><stop offset=".7" stopColor="#0f8cff" /><stop offset="1" stopColor="#ffb22e" /></linearGradient>
                      <linearGradient id="cvf" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="rgba(15,140,255,.22)" /><stop offset="1" stopColor="rgba(15,140,255,0)" /></linearGradient>
                    </defs>
                    {[60, 120, 180, 240].map((y) => <line key={y} x1="0" x2="1000" y1={y} y2={y} stroke="#e3effa" />)}
                    <path d="M20 280 C 300 270, 520 230, 700 120 L 700 280 Z" fill="url(#cvf)" />
                    <path d="M20 280 C 300 270, 520 230, 700 120" fill="none" stroke="url(#cv)" strokeWidth="4" strokeLinecap="round" />
                    <path d="M700 120 C 780 90, 880 70, 980 40" fill="none" stroke="#ffb22e" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
                    <line x1="700" x2="700" y1="20" y2="290" stroke="#b8d6f2" strokeDasharray="4 6" />
                    <circle cx="20" cy="280" r="7" fill="#0f8cff" />
                    <circle cx="700" cy="120" r="9" fill="#ffb22e" />
                    <text x="34" y="262" fill="#4f6b87" fontSize="20">launch</text>
                    <text x="520" y="40" fill="#4f6b87" fontSize="20">{GRADUATE_AT_ZEC} ZEC raised · own pool</text>
                    <text x="320" y="228" fill="#7a90a6" fontSize="20">bonding curve</text>
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="sec tight last">
          <div className="shell">
            <div className="cta-card">
              <Friend c="zelly" size={96} style={{ top: 28, left: 40 }} />
              <Friend c="green" size={60} style={{ bottom: 30, right: 56 }} />
              <Friend c="pink" size={44} style={{ top: 40, right: 140 }} />
              <small>No account · nothing to install</small>
              <h2>Launch your token.<br />Keep your wallet to yourself.</h2>
              <p>The private launchpad paired with $ZEC. Fund a burner from a shielded Zcash address, launch in one signature, trade against Zcash.</p>
              <div className="ctas"><Link href="/pad/launch" className="b-dark">Launch a token</Link><Link href="/pad" className="b-line">Open the app</Link></div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
