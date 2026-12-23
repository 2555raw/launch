# Figxi — site

Landing page for **Figxi**, an onchain GPU cloud on BNB Chain with two sides: rent GPUs by the
second or buy outputs from ready models, and connect your own idle GPU to run jobs and get paid
in USDT. The page is in Chinese by default, with an English mode (the 中文/EN button or `?lang=en`).

The layout, spacing and motion follow texel.run (Geist type, the gray ramp, the foil gradient, the
floating bar, the tabbed demo, the dark bento sections and their notched seams). The "idle to
earning" steps and the idle-hours planner come from idlex.network. Brand, copy and artwork are
Figxi's own.

No build step for the page: plain HTML, CSS and vanilla JS. The server is Node with two dependencies (`pg`, `viem`).

## Structure

```
index.html   the whole page; every translatable element carries its English text in data-en
styles.css   design tokens, layout, dark sections, responsive rules
app.js       language switch, menus, tabbed demo, bento animations, four-step player,
             idle planner, post-quantum demo, wallet modal, FAQ
assets/      mark.svg (favicon)
```

## The server

`server.js` serves the page and a small API from one Node process (`npm start`). Without
`DATABASE_URL` it serves the page only, and the page runs as a labelled demo, as before.

```
server.js            static files (only the page and assets/) and /api
server/config.js     every environment variable, with what turns each feature on
server/db.js         Postgres tables (created on start), credits ledger
server/auth.js       sign-in with a wallet: one-time message, signature check, session cookie
server/chain.js      BNB Smart Chain reads: top-up transactions, Chainlink BNB/USD, $FIGXI balances
server/deposits.js   credit a confirmed top-up once
server/zec.js        Zcash top-ups: invoices for an exact amount, matched on a public explorer
server/zaddr.js      Zcash t1 address check
server/catalog.js    the models (fal.ai endpoints), our cost and our price per unit
server/jobs.js       charge, send to fal.ai, follow the job, refund on failure
server/test/         end-to-end tests (real Postgres, a stand-in for fal.ai, BNB Chain read-only)
```

### Environment variables

| Variable | Turns on | Notes |
| --- | --- | --- |
| `DATABASE_URL` | accounts: wallet sign-in, credits, history | Railway Postgres: `${{Postgres.DATABASE_URL}}` |
| `TREASURY_ADDRESS` | top-ups in USDT, USDC and BNB | the wallet that receives payments; its key never goes on the server |
| `ZEC_ADDRESS` | top-ups in ZEC (Zcash) | a transparent `t1…` address; its keys stay in your wallet |
| `ZEC_CONFIRMATIONS`, `BLOCKCHAIR_KEY` | | default 5; the Blockchair key is optional (the free tier allows about 1,440 reads a day) |
| `FAL_KEY` | real image, video, voice and 3D outputs | from fal.ai, billed to that account per output |
| `FIGXI_CA` | free daily outputs for $FIGXI holders | the token contract once it launches on Flap |
| `FIGXI_HOLDER_MIN`, `FREE_IMAGES_PER_DAY`, `FREE_VIDEOS_PER_DAY` | holder quota | defaults 1000, 50, 2 |
| `BSC_RPC_URL` | | defaults to the public BNB Chain RPC |
| `MIN_DEPOSIT_USD`, `DEPOSIT_CONFIRMATIONS` | | defaults 1 and 5 |
| `SITE_HOSTS` | | host names a sign-in message may name, default `figxi.run` |

`GET /api/config` lists which features are on. Nothing on the server holds a private key: the
server never signs or sends a transaction. Users pay from their own wallet, and the server only
reads the chain to check the transfer.

### How money moves

1. A user signs in by signing a message (no gas, no transaction).
2. They send USDT, USDC or BNB on BNB Smart Chain from that wallet to `TREASURY_ADDRESS`.
   The server finds the transfer in the transaction's receipt, waits for the confirmations,
   and adds credits: 1 USDT or USDC = 1 credit; BNB at the Chainlink BNB/USD price.
   A transaction is credited once, and only to the wallet that sent it.
3. ZEC: the user asks for an invoice in dollars. The server prices it in ZEC at the live
   Kraken ZEC/USD price (checked against CoinGecko) and adds a tail of under 0.0001 ZEC so that
   no two open invoices ask for the same amount. Once a payment of exactly that amount to
   `ZEC_ADDRESS` has enough confirmations on Blockchair, the invoice is paid and credited, once.
   Users may pay from a shielded address; the receiving address is transparent so the server
   can see payments without holding a viewing key. Invoices last 60 minutes; a payment sent
   before expiry is still credited when it confirms.
4. Each output is charged before it is sent to fal.ai and refunded if it fails, times out or is
   blocked by the safety filter. Prices sit 40% above fal.ai's cost.

### Tests

```
TEST_DATABASE_URL=postgres://user@host/db npm test
```

## What is real and what is simulated

- **Real when the server is configured:** wallet sign-in, the credits balance, top-ups in USDT,
  USDC, BNB and ZEC, and outputs from the nine models in the Models tab, with history in the account
  window.
- **Still simulated:** GPU rental, the node network and earnings, routing, agents and 402
  payments, onchain receipts, the post-quantum transfer demo, and the network figures on the page.

## Run it

```bash
npm install
npm start                       # http://localhost:8080; add the variables above to switch features on
```

`python3 -m http.server` still works for the page alone, in demo mode.
