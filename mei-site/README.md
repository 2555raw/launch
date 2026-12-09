# SHAO 芍

Custom stock indexes, live quotes, verifiable calls and a stock-paired token launchpad
for Shanghai, Shenzhen, Hong Kong and US-listed Chinese stocks, on BNB Chain, in pink and
red (芍 = peony). Chinese by default, English one click away.

芍花之意 —— 甜美 · 细腻 · 天然之美 · 温柔
(sweetness, delicacy, natural beauty and tenderness)

## Run it

```bash
npm install
npm start          # http://localhost:8080
```

| Env var | Default | What |
| --- | --- | --- |
| `PORT` | `8080` | HTTP port |
| `DATA_DIR` | `./data` | db.json, token metadata, fonts |
| `PUBLIC_URL` | from request | base URL used in share links / OG images |
| `TRUST_PROXY` | on when `RAILWAY_ENVIRONMENT` is set | trust the last `X-Forwarded-For` entry for rate limiting; leave off when no proxy is in front |
| `CHAIN_ID` | `56` | 56 BSC, 97 BSC testnet, 31337 local |
| `BSC_RPC` | public RPC | RPC URL for the indexer |
| `LAUNCHPAD_ADDRESS` | — | ShaoStockLaunchpad address (from /deploy or the deploy script) |
| `QUOTER_ADDRESS` | PancakeSwap QuoterV2 on 56 / 97 | quoter used for prices and routes (only needed off BSC) |
| `LAUNCHPAD_BLOCK` | `0` | deploy block, where indexing starts |
| `BASKET_ROUTER_ADDRESS` | — | ShaoBasketRouter address |

Node 20+. Without contract addresses the launchpad and basket buttons say they are not
deployed yet; everything else works.

## What is real

- **Quotes**: 64 stocks plus SSE, SZSE, HSI, HSCEI, KWEB and USD/CNH, from Tencent's quote
  feed, refreshed every 20 s.
- **Indexes**: computed from daily closes (Yahoo Finance), in USD, 1 Dec 2025 = 1000.
  Official indexes go live on 1 Sep 2026; before that the chart is a dashed backtest.
- **Create index**: real backtest of your weights, then publish. Publishing is signed
  with your wallet (no gas), and the index gets its own page and live level.
- **Calls**: long/short on any stock or index, 7/30/90 days. The entry price is taken by
  the server when it receives the signed call, and the call settles on the first close
  after its end date. Leaderboard ranks by average return.
- **Follow, watchlist, holdings** (BNB balance on BNB Chain), my calls, docs.
- **Logos**: real company logos in `assets/logos/`.

Signed requests use `personal_sign`, are valid for 10 minutes and cannot be replayed.
Limits: 40 writes per IP per hour, 5 calls and 5 indexes per address per day.

- **Launchpad** (`ShaoStockLaunchpad`): every token is paired with an on-chain stock token
  (BABAB, PDDB, BILIon…) in a new 1% PancakeSwap V3 pool. The whole 1B supply sits in one
  single-sided position from the launch price up, held by the contract forever (no withdraw
  function), so the price can't trade below launch; pool fees are paid 50/50 to the creator and
  the treasury by a public `collect()`. Buys and sells go BNB → stock token → token through the
  PancakeSwap V3 router.
- **Basket buy**: one transaction buys every tokenized stock of an investable index.
- **News** per company, **earnings/dividend calendar**, **price alerts** (browser
  notifications), **light mode**, **share images** for X (`/s/index|call|token/:id`).

## Contracts (`contracts/`)

```bash
cd contracts && npm install && npm test        # 11 tests
PRIVATE_KEY=0x... TREASURY=0x... npm run deploy:testnet   # BSC testnet first
PRIVATE_KEY=0x... TREASURY=0x... npm run deploy:bsc       # mainnet
```

Easiest: open `/deploy` on your server (or `deploy.html`), connect MetaMask and deploy from
your own wallet; the page prints the env vars for Railway and the BscScan verify commands.
Rebuild it after changing a contract with `npm run build:deploy-page`.
The CLI deploy script does the same and prints the env vars for the server. `scripts/local.js` sets up a full
local chain (DEX, launchpad, basket router, test tokens) for `npx hardhat node`.
Internal security review: `contracts/AUDIT.md` (no critical/high/medium findings, 22 tests).
**It is not a professional audit. Get one before mainnet.**

## Before publishing

In `index.html`, `SHAO_CONFIG`:

- `xHandle`: the X account, `shaobnb_` (x.com/shaobnb_).
- `api`: leave `''` if the same server serves the page, or the API's URL otherwise.

## Deploy

Railway: new project from the GitHub repo, Root Directory `mei-site`, add a volume mounted
at `/data`, set `DATA_DIR=/data` plus the chain vars above. `railway.json` sets the start
command and the `/healthz` health check. Any other Node host works the same way.

## Files

```
index.html     header, footer, SHAO_CONFIG
styles.css     brand variables at the top (--pink, --red, …), then every view
data.js        stock universe, official indexes, symbol mapping (shared with the server)
i18n.js        zh / en strings and docs
docs.html      standalone docs site (opens from the footer, also at /docs)
deploy.html    deploy the contracts from your wallet (/deploy), generated
app.js         routing, views, charts, wallet, launchpad, alerts
abi.js         contract ABIs (browser + server)
server.js      static files + API
chain.js       on-chain indexer for the launchpad
extras.js      news + earnings calendar
og.js          share images
contracts/     Solidity + tests + deploy scripts
assets/tiles/  company logo tiles
```
