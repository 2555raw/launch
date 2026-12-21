# Baoqi

A non-custodial marketplace for tokenized assets: stocks, ETFs, commodities, private credit and
treasuries from every issuer, on every chain. Buy, sell, bridge, schedule, hold in vaults, lend and
borrow, all from your own wallet.

Baoqi is a fork of the open-source [Verdex](https://github.com/useverdex/verdex) codebase (MIT).
It keeps Verdex's product and technology and ships a new brand, a blue theme and a few deliberate
changes (see "Differences from Verdex" below). Several features run on contracts that **Verdex**
deployed; the UI says so wherever that happens.

## What it does

- **Markets.** Every tokenized asset grouped by underlying (NVDA from Ondo, xStocks, bStocks,
  Robinhood, Coinbase in one row), with chains, prices, issuers, private markets and a watchlist.
- **Swap and Bridge.** Live routes through the LI.FI aggregator. Any EVM chain in, any listed asset
  out. "Send to" delivers the output to another address (the trade is public onchain like any other).
- **Auto-Invest, Orders, Vaults, Strategies.** Recurring buys, limit and stop orders, target
  allocations with drift rebalancing, shareable strategies. Each trade is confirmed in the wallet;
  the "without you" variants use Verdex's onchain contracts and executor.
- **Long and short.** Perps on Chinese and US companies through Aster's order book, funded with USDT on
  BNB Chain. A browser-held trading key, authorised once by the wallet, places orders and cannot withdraw.
- **Launchpad.** Tokens created on Flap in one transaction, each with an ML-DSA-65 launch certificate.
- **Indexes.** Create, buy and sell onchain baskets through Verdex's Index factory and router on
  Robinhood Chain and Base.
- **Earn and Lend.** Uniswap v3 stock pools, idle-asset yield, Verdex Lend, term loans, leverage,
  options.
- **Agent.** Plain-language drafts of orders, plans and vaults. Bring your own Anthropic or OpenAI
  key (kept in the browser, sent only to that provider). Nothing happens until you approve a card
  and confirm in the wallet.
- **Installable app** (PWA) with optional push notifications.

## Differences from Verdex

- New name, logo and a blue theme (`#1346E7` / `#5A8AF5`).
- The VERDEX token pages (token, treasury, holders, vote, numbers) and holder perks are removed.
  Baoqi adds **no fee** by default (`VITE_PLATFORM_FEE=0`). Fees coded into Verdex's contracts
  (Index router, Leverage, Lend reserve) still apply and are labelled as Verdex contract fees.
- "Private swap" is renamed "Send to" with accurate copy: it changes the recipient, it does not hide
  the trade.
- The server no longer runs the VERDEX treasury loop or serves the token endpoints.

## Non-custodial by construction

Baoqi never holds funds or keys. The site requests accounts only after the user clicks Connect,
never signs messages, and sends transactions only through the user's own wallet. Plans and vaults are
stored in the browser for the wallet that created them. See [SECURITY.md](SECURITY.md).

## Stack

- React 19, TypeScript, Vite 7, MUI 7 (Emotion), Motion
- TanStack Query, viem, EIP-6963 wallet discovery, @solana/web3.js
- LI.FI API for quotes, token lists and chains, with bundled snapshots as fallback
- `server.mjs` (Node 22): serves `dist` with SPA fallback, a cached read-only `/api/*`, the gift gas
  relay, web push, and the optional executors

## Develop

```bash
npm install
npm run dev          # http://localhost:5173
npm run lint
npm run build        # typecheck + production build into dist/
node server.mjs      # serve dist + /api on :8080 (PORT)
```

Copy `.env.example` to `.env` for the optional build variables (`VITE_LIFI_API_KEY`,
`VITE_PLATFORM_FEE`, `VITE_LIFI_INTEGRATOR`, contract address overrides).

Server variables, all optional: `PORT`, `RPC`, `EXECUTOR_KEY` (turns on the executors and the gift
relay; without it they log "off"), `VAPID_PUBLIC` / `VAPID_PRIVATE` (push), `SITE_URL`. Never commit
keys; set them in the host's secret settings.

## Deploy (Railway)

`railway.json` builds with Railpack (`npm run build`) and starts `node server.mjs`, health check `/`.
In a monorepo, create a service from the repository and set its root directory to `prisma-markets`.

## License

MIT, see [LICENSE](LICENSE); the original Verdex copyright notice is kept.

Third-party material is not covered by that license and stays under its owners' terms: the chain,
protocol, issuer and token artwork in `public/logos` and `public/img`, and the market data snapshots in
`public/api` and `public/data`.
