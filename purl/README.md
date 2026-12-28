# PURL

Knit liquidity into price on Robinhood Chain. One deposit, spread across many Uniswap v3 price
steps and signed once. English first, with a full Simplified Chinese version (language picker on
the first visit, switch in the header).

## Pages

| Route | What it does |
| --- | --- |
| `/` | Landing: live ETH / USDG beams, pool depth, circles, what it can and cannot do |
| `/dashboard` | Chain figures, treemap of every listed coin, movers, stock tokens, your liquidity |
| `/terminal` | Build a weave and sign it in one `multicall` to the Uniswap v3 position manager |
| `/markets` | Every coin and stock token, sortable, with its pools |
| `/positions` | Your position NFTs: value, range, uncollected fees, collect and remove |
| `/circles` | Circles board: deploy the PURL Circles contract, join, leave, live members and weight |
| `/map` | Depth of any Uniswap v3 pool on the chain |
| `/launch` | Create and price a new Uniswap v3 pool |
| `/stats` | Blocks, gas, volume by exchange, pools paying the most fees |
| `/docs/*` | Documentation in both languages |
| `/profile/[address]` | Balances, activity and positions of any wallet |

## Data

- `/api/market`: GeckoTerminal, the 100 most traded pools on `robinhood`, grouped into coins (90 s cache).
- `/api/depth`: the pool's own tick bitmap and ticks, read over RPC (60 s cache).
- `/api/chain`: blocks and fee history (8 s cache).
- `/api/rpc`: read-only JSON-RPC relay for the browser (the public RPC sometimes sends a duplicated CORS header).

PURL has no contracts of its own. Addresses live in `lib/chain.ts`; set `TOKEN_ADDRESS` there to
show a token contract box in the hero and footer.

## Run

```bash
npm install
npm run dev     # http://localhost:3000
npm run build && npm start
```

Variables (optional):

- `NEXT_PUBLIC_SITE_URL`: canonical URL for metadata and the sitemap.
- `NEXT_PUBLIC_CIRCLES_ADDRESS`: the deployed PURL Circles contract. Deploy it from `/circles`
  with a wallet on Robinhood Chain (about 0.00001 ETH of gas), then set this and redeploy.

## Contracts

`contracts/PurlCircles.sol` is a membership registry: 5 circles, 32 members each, one circle per
wallet, first member is captain. It holds no funds. `lib/circlesArtifact.ts` holds its ABI and
bytecode (solc 0.8.28, optimizer 200, evm shanghai). It has not been audited.

## Railway

Root directory `purl`. `railway.json` builds with `npm run build` and starts with `npm start`,
which listens on `$PORT`.
