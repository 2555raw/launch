# Ysley: one screen for Elysium and Hyperliquid

Trading around Hyperliquid today means keeping a lot of tabs open. One for a DEX to swap tokens on Elysium. One for Hyperliquid to trade perps. Another for an explorer to check that a transfer went through. Each of them has its own layout, its own buttons and its own way of asking your wallet to sign. It works, but it is slow, and slow is where mistakes happen.

Ysley puts all of that on one screen. You can swap any token on Elysium, send HYPE or USDC, and trade perps on Hyperliquid without leaving the page. Your own wallet signs every step, and Ysley never holds your funds.

## What you can do

Open the app at ysley.xyz and you land on the Trade screen. At the top you see your wallet balance in dollars, read live from Elysium. Below it there are four tabs.

**Swap.** Pick any two tokens on Elysium. Ysley asks the KyberSwap aggregator for the best route across every pool on the chain and shows you the quote, the minimum you will receive and the router the trade goes through. Before your wallet asks you anything, the swap is simulated on mainnet. If it would fail, you see why instead of paying gas for nothing. The first time you sell a token, your wallet approves exactly the amount of that swap, never an unlimited allowance.

**Buy.** The same swap, opening straight on the token you want to buy. It is the shortest way from USDC or HYPE to a new token on Elysium.

**Send.** Move HYPE or USDC to any address on Elysium. Ysley checks the address and your balance before your wallet opens, and keeps track of the transfer until it confirms.

**Perps.** This is where the screen opens up. The Perps tab takes the whole width of the window, like an exchange.

## Perps on Hyperliquid, properly

On the left you get a live candle chart from Hyperliquid for the 40 most traded markets: BTC, ETH, HYPE, SOL and the rest. Switch between 15 minutes, 1 hour, 4 hours and 1 day. The chart draws the mark price, and when you have a position it also draws your entry and your liquidation price, so you always know where you stand.

On the right you get the live order book and the order form. Choose long or short, a size in dollars and your leverage, up to the maximum Hyperliquid allows for that market (40x on BTC). Send a market order, which never fills more than 3% away from the mark price, or a limit order that rests on the book until it fills. Click any level in the order book and it becomes your limit price.

You can attach a take profit and a stop loss to any new order. If you put one on the wrong side of the price, Ysley tells you before anything is sent.

Below the chart you see your open positions with entry, liquidation price and live profit or loss. Each one closes with a single click. Your open orders sit right under them with a cancel button, and your latest fills under that.

## Your keys stay yours

Perps run from your own Hyperliquid account. You deposit USDC on Hyperliquid once, and Ysley sends orders from that account. If your balance there is zero, the app tells you how to deposit instead of letting you click into an error.

To trade without signing every single order, your wallet approves one trading key for Hyperliquid. The key is created in your browser and stays there. It can place and cancel orders and nothing else: Hyperliquid does not let it withdraw or transfer your money. You can turn it off from the Perps tab at any time, and revoke it on Hyperliquid as well.

Everything else is a transaction your own wallet shows you and signs. Ysley builds it; nothing moves unless you approve it. There is no account to create, no deposit into Ysley and nothing for Ysley to freeze.

## No added fees

Ysley adds nothing on top. You pay gas on Elysium, the pool fees in the swap route and Hyperliquid's own trading fees and funding. That is it.

## Why Elysium

Elysium is Kinetiq's chain for Hyperliquid. It settles to HyperEVM, uses HYPE for gas and opened its mainnet on 9 November 2026. Swaps there are fast and cheap, and the tokens built on it trade next to the deepest onchain perps market there is. Putting both in one app is the obvious thing to do.

## Built in the open

We check our own work. The code that builds and signs every Hyperliquid order is compared, byte for byte, with Hyperliquid's official SDK, and that check ships with the code so anyone can run it. The site loads no outside scripts and only talks to the services it needs: Elysium, Hyperliquid, KyberSwap and the price feeds.

## What comes next

Next on the list is a board of the most traded tokens on Elysium and more order types for perps. Further out is a private balance: deposits that cannot be linked to the trades made from them, with screening of illicit funds. We will only call it private once it is built and audited.

## Try it

Open ysley.xyz, connect MetaMask or Rabby and make your first swap in under a minute. If you want to trade perps, deposit some USDC on Hyperliquid first, approve the trading key once, and you are ready.

Swap on Elysium, perps on Hyperliquid, one screen, your own wallet.

ysley.xyz · @YsleyApp
