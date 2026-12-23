# Zelly: the private launchpad paired with $ZEC

*Launch your token, trade against Zcash, keep your wallet to yourself.*

Every launchpad on Solana makes the same quiet trade: you get speed and a bonding curve, and in exchange your wallet becomes public property. The moment you launch or buy, anyone can open an explorer, follow the funds back, and see everything else that wallet has ever touched. For a lot of people, the hardest part of launching a coin isn't the launch. It's the eyes on their wallet.

Zelly is built around a simple idea: you shouldn't have to show your wallet to take part. It's a launchpad where every coin is paired with ZEC from its first block, and where you trade from a burner funded straight from Zcash, never from your own wallet.

## What Zelly is

Zelly is a launchpad on Solana, built on **Raydium LaunchLab**. The difference is in what each coin trades against. On most pads a coin is paired with SOL. On Zelly every coin is paired with **ZEC**, Zcash's coin, through LaunchLab's ZEC curve.

That means:

- Every buy and sell on the curve is priced and settled in ZEC.
- When a coin raises **12 ZEC**, it graduates to its own Raydium pool with the liquidity locked. Nobody can pull it.
- Of the 1 billion supply, 793.1 million are sold on the curve. There's no team allocation.

## The round trip: Zcash in, coins traded, Zcash out

Using Zelly comes down to four steps, and your own wallet is in none of them.

1. **Make a burner.** A fresh wallet is created in your browser. It signs without pop-ups, you can export its key at any time, and you can burn it when you're done. Nothing links it to the wallets you already use.
2. **Fund it from Zcash.** You send ZEC from a shielded Zcash address to a one-time deposit address. NEAR Intents delivers it to the burner as ZEC on Solana, plus a little SOL for network fees. A shielded sender isn't visible on any chain.
3. **Launch or trade.** One signature launches your coin on Raydium LaunchLab, paired with ZEC, with an optional first buy in the same transaction so nobody can get in before you. Buying and selling are one click.
4. **Send it home.** Sell, then send the ZEC back to any Zcash address. Shield it when it arrives and the trail ends there.

## No accounts, no trackers

Privacy isn't just about the chain. It's also about the site you use.

- **No sign-up.** No email, no account, no password.
- **No analytics or cookies.** The page loads no third-party tracking scripts.
- **RPC behind a proxy.** Your browser talks only to Zelly. Solana RPC providers see Zelly's server, not your IP.
- **Quoted before you sign.** Every launch and every trade is built in your browser and shown as a quote, with its minimum out, before anything is signed.

## Honest about what stays public

Zelly doesn't pretend to do the impossible. Solana is a public ledger, and no Solana app can be invisible. Here's exactly where the line falls:

| Question someone could ask | Answer |
|---|---|
| Which Zcash wallet paid for this? | **Hidden.** You send from a shielded address. |
| Is this burner your Phantom wallet? | **Hidden.** It's a fresh wallet made in your browser. |
| Who is behind this IP? | **Hidden.** Every call goes through Zelly's proxy. |
| What did the burner buy and sell? | **Public.** Trades on Solana can be seen. They just don't point to you. |
| Did that deposit and that payout go together? | **Guessable.** Round amounts and waiting before you trade make them harder to match. |

## Fees

At most **1.75%** per trade on the curve, charged on chain:

- **1%** to Zelly, the platform fee charged by LaunchLab itself. Nothing is added on top.
- **0.5%** to the launcher, paid to the wallet that launched the coin (which can be a burner too).
- **0.25%** to Raydium, LaunchLab's own fee, the same on every LaunchLab coin.

Moving ZEC between Zcash and Solana adds no Zelly fee.

## Meet Zelly and her friends

Zelly has a face: a little yellow cat floating above the clouds, with a group of friends peeking over them. They appear all over the site, from the landing page to the burner wallet, because a privacy tool doesn't have to feel cold or intimidating. It can be bright, friendly and simple.

## Get started

1. Go to **zelly.fun**.
2. Make a burner and fund it from a shielded Zcash address.
3. Launch your token, or buy one of the coins already trading against ZEC.

Follow **@zellyfun** on X for new launches. It's the only official account.

---

*Zelly is an independent interface. Coins are created on Raydium LaunchLab, and ZEC moves between Zcash and Solana through NEAR Intents. Zelly is not affiliated with the Zcash Foundation, Electric Coin Co., Raydium or NEAR. Coins can go to zero. Nothing here is financial advice.*
