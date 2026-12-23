import type { Metadata } from "next";
import Link from "next/link";
import {
  BRAND, GRADUATE_AT_ZEC, PLATFORM_FEE_PPM, CREATOR_FEE_PPM, RAYDIUM_FEE_PPM, LAUNCH_RENT_SOL, ZEC_MINT,
} from "@/lib/config";
import { pct } from "@/lib/format";

export const metadata: Metadata = { title: "How it works" };

export default function Docs() {
  return (
    <article className="prose">
      <div className="page-head"><div><h1 className="with-friend"><img className="friend" src="/friend-blue.png" alt="" width={56} height={56} />How {BRAND} works</h1><p>And, as plainly as we can put it, how private it is.</p></div></div>

      <h2>In one paragraph</h2>
      <p>
        {BRAND} is a launchpad for coins that trade in ZEC on Solana. You make a <b>burner wallet</b> in your browser, fund it from a
        <b> shielded Zcash address</b> through NEAR Intents, launch or trade coins on Raydium LaunchLab from that burner, and send what is left back
        to Zcash. Your everyday wallet is never part of it.
      </p>

      <h2 id="what-is-hidden">What is hidden</h2>
      <ul>
        <li><b>Which Zcash wallet paid.</b> A shielded sender does not appear on the Zcash chain. Only the one-time deposit address and the amount it received are visible.</li>
        <li><b>That the burner is you.</b> It is a brand-new keypair. Nothing ties it to your Phantom or Solflare unless you fund it from them or import it there.</li>
        <li><b>Your IP, from the chain's operators.</b> Every Solana call goes through {BRAND}'s server at <code>/api/rpc</code>, coin pictures through <code>/api/img</code>. RPC providers and image hosts see {BRAND}, not you.</li>
        <li><b>Your identity, from {BRAND}.</b> There are no accounts, no email, no cookies and no analytics. The app itself writes no logs about you (the host, Railway, keeps its own short access logs).</li>
      </ul>

      <h2 id="what-is-not">What is not</h2>
      <ul>
        <li><b>The burner's trades.</b> Solana is a public ledger. Anyone can see what the burner bought, sold and launched. They cannot see who holds it.</li>
        <li><b>The bridge, end to end.</b> The Zcash deposit and the Solana arrival are both public, close in time, and similar in amount. Someone watching both chains can often pair them. With a NEAR Intents partner key, the swap in between settles on NEAR's private shard, but the two ends stay public.</li>
        <li><b>Your IP, from {BRAND}.</b> {BRAND}'s server necessarily sees the requests it forwards. Use Tor or a VPN if that matters to you.</li>
        <li><b>The burner's key, from this browser.</b> It sits in this browser's storage. Anyone with access to the device, or a malicious extension, could take it. Keep only what you are trading in it.</li>
      </ul>

      <h2 id="habits">Good habits</h2>
      <ul>
        <li>Fund with <b>round amounts</b> (0.5, 1, 2 ZEC), not the exact figure you plan to trade.</li>
        <li><b>Wait</b> a while between the deposit arriving and your first trade, and between your last sale and cashing out.</li>
        <li>Use a <b>new burner</b> for each coin you launch, and burn it when you are done.</li>
        <li>Cash out to a <b>fresh transparent address</b> and shield it straight away.</li>
        <li>Never send to the burner from an exchange or a wallet that carries your name.</li>
      </ul>

      <h2>Launching</h2>
      <p>
        A launch is one signature: it creates the coin and its pool on Raydium LaunchLab, paired with ZEC (<code>{ZEC_MINT}</code>), with an optional first buy
        in the same transaction so nobody can buy before you. Every coin has a supply of 1,000,000,000, of which 793,100,000 is sold on its bonding curve. The
        launch costs about {LAUNCH_RENT_SOL} SOL of network rent and nothing else.
      </p>
      <p>
        At {GRADUATE_AT_ZEC} ZEC raised, the coin graduates: its liquidity moves to its own Raydium pool and is locked. From then on it trades in the{" "}
        <Link href="/pad/terminal">Terminal</Link>.
      </p>

      <h2 id="fees">Fees</h2>
      <ul>
        <li><b>{pct(PLATFORM_FEE_PPM)}</b> to {BRAND}, taken on chain by LaunchLab on every trade on the curve.</li>
        <li><b>{pct(CREATOR_FEE_PPM)}</b> to the wallet that launched the coin.</li>
        <li><b>{pct(RAYDIUM_FEE_PPM)}</b> to Raydium, its own LaunchLab fee.</li>
      </ul>
      <p>{BRAND} adds nothing to moving ZEC in and out. NEAR Intents' own network costs show in each quote before you send.</p>

      <h2>Before you sign</h2>
      <p>
        Every launch and trade is built in your browser with Raydium's SDK and shown to you as a quote, with the minimum you will receive, before anything is signed.
        The burner signs only after you press confirm.
      </p>

      <h2 id="risks">Risks</h2>
      <ul>
        <li>Most coins go to zero. Anyone can launch one, with any name and any picture.</li>
        <li>Losing the burner's key loses what is in it. Export it.</li>
        <li>{BRAND} depends on Raydium LaunchLab, NEAR Intents and Solana. If any of them is down, so is that part of {BRAND}.</li>
        <li>Nothing here is financial advice, and privacy rules differ from one country to the next.</li>
      </ul>
    </article>
  );
}
