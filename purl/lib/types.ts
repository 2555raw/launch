export type Timeframe = '1h' | '6h' | '24h'

export type PoolRow = {
  address: string
  name: string
  dex: string
  dexName: string
  base: string
  quote: string
  baseSymbol: string
  quoteSymbol: string
  feePct: number | null
  liquidityUsd: number
  volume: Record<Timeframe, number>
  swaps: Record<Timeframe, number>
  traders24h: number
  change: Record<Timeframe, number | null>
  basePriceUsd: number
  createdAt: string | null
  isUniV3: boolean
}

export type Coin = {
  id: string // token address, or 'eth'
  symbol: string
  name: string
  image: string | null
  isStock: boolean
  /** Region of a stock token's company: US, or China (US-listed Chinese companies). */
  region: 'us' | 'cn' | null
  /** Has a Uniswap v3 pool with real liquidity, so it can be bought right here. */
  buyable: boolean
  priceUsd: number
  change: Record<Timeframe, number | null>
  /** Prices 24h, 6h, 1h and 5m ago and now, back-solved from GeckoTerminal's change figures. */
  spark: number[]
  volume: Record<Timeframe, number>
  swaps: Record<Timeframe, number>
  liquidityUsd: number
  pools: string[]
}

export type MarketSnapshot = {
  updatedAt: number
  ethUsd: number
  ethChange: Record<Timeframe, number | null>
  coins: Coin[]
  pools: PoolRow[]
  totals: Record<Timeframe, { volume: number; swaps: number; fees: number; up: number; down: number }> & {
    liquidity: number
    pools: number
    coins: number
  }
  source: 'live' | 'stale'
}

export type DepthBucket = { lo: number; hi: number; usd: number; side: 'below' | 'above' | 'mixed'; amount0: number; amount1: number }

export type DepthSnapshot = {
  pool: string
  token0: { address: string; symbol: string; decimals: number }
  token1: { address: string; symbol: string; decimals: number }
  fee: number
  tickSpacing: number
  tick: number
  price: number // token0 in token1
  token0Usd: number
  token1Usd: number
  range: number
  buckets: DepthBucket[]
  belowUsd: number
  aboveUsd: number
  block: number
  updatedAt: number
}

export type ChainSnapshot = {
  block: number
  gasGwei: number
  baseFees: number[] // gwei, oldest first
  gasUsed: number[] // 0..1, oldest first
  blockTime: number | null // seconds
  txCount: number | null // transactions in the latest block
  updatedAt: number
}
