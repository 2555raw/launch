# MEI 梅

Custom stock indexes, live quotes and verifiable calls for Shanghai, Shenzhen, Hong Kong
and US-listed Chinese stocks. Same layout as the original index site, rebranded pink and
red under the name **MEI 梅** (梅 = plum blossom). Chinese by default, English one click
away (中 / EN in the header, saved in `localStorage`).

## Run it

```bash
npm install
npm start          # http://localhost:8080
```

| Env var | Default | What |
| --- | --- | --- |
| `PORT` | `8080` | HTTP port |
| `DATA_DIR` | `./data` | where `db.json` (published indexes, calls, follows) is kept |

Node 20 or later. The only dependency is `ethers`, used to check wallet signatures.

Opened without the server (as plain files, or inside a preview), the site still works on
built-in sample data and shows a "示例数据 · 未连接 MEI 服务器" badge.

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

## What is not live yet

Launching a token and buying an index basket need smart contracts on BNB Chain. None are
deployed: those buttons open a notice saying so. Once contracts are written, audited and
deployed, put their addresses in `MEI_CONFIG.contracts` in `index.html`.

## Before publishing

In `index.html`, `MEI_CONFIG`:

- `xHandle`: placeholder `mei_markets`; put your real X account.
- `api`: leave `''` if the same server serves the page, or the API's URL otherwise.

## Deploy

Any Node host works (Railway, Render, Fly, a VPS). Start command `npm start`; mount a
persistent volume and point `DATA_DIR` at it, or published indexes and calls are lost on
each redeploy.

## Files

```
index.html     header, footer, MEI_CONFIG
styles.css     brand variables at the top (--pink, --red, …), then every view
data.js        stock universe, official indexes, symbol mapping (shared with the server)
i18n.js        zh / en strings and docs
app.js         routing, views, charts, wallet, signed requests
server.js      static files + API (quotes, history, indexes, calls)
assets/logos/  company logos
```
