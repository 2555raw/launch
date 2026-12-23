# Why we built Zelly

Every time I launched a coin on Solana, the same thing happened. Within minutes people had my wallet open on Solscan, scrolling through everything I'd ever bought, sold or sent. Old bags, old mistakes, which CEX I withdraw from. All of it, because I clicked "create".

That's just how Solana works, and I get it. But it always felt like a weird price to pay for launching a memecoin.

So we built Zelly.

## So what is it

Zelly is a launchpad on Solana. Under the hood it uses Raydium LaunchLab, same curve, same graduation to a Raydium pool. The one big difference: coins on Zelly are paired with ZEC instead of SOL.

You buy with ZEC, you sell for ZEC. When a coin hits 12 ZEC raised it graduates to its own pool and the liquidity gets locked. Supply is 1B, about 793M sold on the curve, no team allocation.

Why ZEC? Because Zcash is the one coin where you can actually hide where the money came from. And that's the whole point.

## How you use it

You don't have to connect your main wallet at all.

The site makes you a burner wallet right in your browser. You fund it by sending ZEC from a shielded Zcash address, and NEAR Intents drops it on Solana as ZEC, plus a bit of SOL for fees. Nobody can see who sent it, because on Zcash's shielded side there's nothing to see.

From there you launch a coin or trade like on any other pad. If you launch, you can do your first buy in the same transaction so no bot gets in ahead of you.

When you're done, sell, send the ZEC back to a Zcash address and shield it. That's the end of the trail.

## The boring privacy stuff

No sign up, no email. We don't run analytics or put cookies on you. Calls to Solana go through our server, so RPC providers see us, not your IP. And every trade shows you a quote with the minimum you'll get before you sign anything.

## What we can't hide

I'd rather say this upfront than have someone find out later. Solana is public. Your burner's trades are on chain and anyone can look at them. What they can't do is tie that burner to you, because it didn't exist before today and it was paid for from a shielded address.

There's one thing to be careful with. If you deposit exactly 3.5 ZEC and a few minutes later 3.5 ZEC comes out on the other side, someone patient could connect the two. Use random amounts and don't rush, and that gets a lot harder.

## Fees

1.75% max per trade while a coin is on the curve. 1% goes to Zelly, 0.5% to whoever launched the coin, and 0.25% is Raydium's own cut that every LaunchLab coin pays. Moving ZEC between Zcash and Solana doesn't cost you anything extra from us.

## About the cat

Yeah, there's a yellow cat floating on a cloud, and she has friends. Privacy tools usually look like they were designed to scare you off. We wanted the opposite. It should feel easy, a bit silly even, and still do the job.

## Try it

zelly.fun. Make a burner, send some ZEC from a shielded address, and launch something or buy something.

We're @zellyfun on X. That's the only account, so ignore anything else claiming to be us.

---

*Zelly is an independent interface. Coins are created on Raydium LaunchLab and ZEC moves between chains through NEAR Intents. We're not affiliated with the Zcash Foundation, Electric Coin Co., Raydium or NEAR. Memecoins can go to zero. Not financial advice.*
