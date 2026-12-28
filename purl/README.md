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
| `/circles` | Founding circles (contract not deployed yet, so everything reads zero) |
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

Optional: `NEXT_PUBLIC_SITE_URL` (canonical URL for metadata and the sitemap).

## Railway

Root directory `purl`. `railway.json` builds with `npm run build` and starts with `npm start`,
which listens on `$PORT`.
