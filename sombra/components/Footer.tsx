import Link from "next/link";
import { BRAND, SUBLINE, TAGLINE, X_HANDLE } from "@/lib/config";
import { Brand } from "./Nav";

export default function Footer() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot-grid">
          <div>
            <Brand />
            <p style={{ maxWidth: 320, marginTop: 14 }}>{TAGLINE} {SUBLINE}</p>
            <p><a href={`https://x.com/${X_HANDLE}`} rel="noreferrer noopener" target="_blank">@{X_HANDLE}</a></p>
          </div>
          <div>
            <h4>App</h4>
            <Link href="/pad">Coins</Link>
            <Link href="/pad/launch">Launch</Link>
            <Link href="/pad/wallet">Burner wallet</Link>
            <Link href="/pad/terminal">Terminal</Link>
          </div>
          <div>
            <h4>Privacy</h4>
            <Link href="/pad/docs#what-is-hidden">What is hidden</Link>
            <Link href="/pad/docs#what-is-not">What is not</Link>
            <Link href="/pad/docs#habits">Good habits</Link>
          </div>
          <div>
            <h4>Learn</h4>
            <Link href="/pad/docs">How {BRAND} works</Link>
            <Link href="/pad/docs#fees">Fees</Link>
            <Link href="/pad/docs#risks">Risks</Link>
          </div>
        </div>
        <p className="legal">
          {BRAND} is an independent interface. Coins are created on Raydium LaunchLab, and ZEC moves between Zcash and Solana through NEAR Intents.
          {" "}{BRAND} is not affiliated with the Zcash Foundation, Electric Coin Co., Raydium or NEAR. Solana is a public ledger: {BRAND} breaks the link between
          your own wallet and what you trade, it does not make Solana transactions invisible. Coins can go to zero. Nothing here is advice.
        </p>
      </div>
    </footer>
  );
}
