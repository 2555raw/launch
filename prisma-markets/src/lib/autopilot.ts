// Pool choice shared by the pages that price a stock: the deepest dollar pool on BNB Chain.
import { BSC_NET, type Pool, type StockToken } from './pools'

// A pool counts as deep enough to route a buy through from this much liquidity.
const DEEP_POOL_USD = 25_000
const DOLLARS = new Set(BSC_NET.quotes.filter((q) => q.symbol !== 'WBNB').map((q) => q.address.toLowerCase()))
export function poolFor(stock: StockToken, pools: Pool[]): Pool | undefined {
  const mine = pools.filter((p) => DOLLARS.has(p.quote.address.toLowerCase()) && (p.token0.address.toLowerCase() === stock.address.toLowerCase() || p.token1.address.toLowerCase() === stock.address.toLowerCase()))
  return mine.sort((a, b) => b.liquidityUsd - a.liquidityUsd)[0]
}
export const deepEnough = (pool: Pool | undefined) => !!pool && pool.liquidityUsd >= DEEP_POOL_USD
