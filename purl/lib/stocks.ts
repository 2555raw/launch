// Robinhood stock tokens and the Uniswap v3 pools that trade them, from the market snapshot.
import { WETH, sameAddr } from './chain'
import type { Coin, MarketSnapshot, PoolRow } from './types'

/** "NVDA / ETH 0.05%" with the stock first, whatever order GeckoTerminal used. */
export function poolLabel(p: PoolRow, stockId?: string) {
  const fee = p.feePct != null ? ` ${p.feePct}%` : ''
  const sym = (s: string) => (s === 'WETH' ? 'ETH' : s)
  const baseFirst = !stockId || sameAddr(p.base, stockId) || (!sameAddr(p.quote, stockId) && !sameAddr(p.base, WETH.address))
  return baseFirst ? `${sym(p.baseSymbol)} / ${sym(p.quoteSymbol)}${fee}` : `${sym(p.quoteSymbol)} / ${sym(p.baseSymbol)}${fee}`
}

export type StockMarket = { coin: Coin; uni: PoolRow | null }

export function stockMarkets(m?: MarketSnapshot): StockMarket[] {
  if (!m) return []
  const pools = new Map(m.pools.map((p) => [p.address, p]))
  return m.coins
    .filter((c) => c.isStock)
    .map((coin) => {
      const uni = coin.pools.map((a) => pools.get(a)).filter((p): p is PoolRow => !!p && p.isUniV3).sort((a, b) => b.liquidityUsd - a.liquidityUsd)[0] ?? null
      return { coin, uni }
    })
    .sort((a, b) => b.coin.volume['24h'] - a.coin.volume['24h'])
}

/** Which coin a pool belongs to (the stock, when one side is a stock). */
export function coinOfPool(p: PoolRow, m?: MarketSnapshot): Coin | undefined {
  return m?.coins.find((c) => c.pools.includes(p.address) && c.id !== 'eth') ?? m?.coins.find((c) => c.pools.includes(p.address))
}

/** US-listed Chinese companies (and China ETFs) that Robinhood tokenizes. */
export const CHINA_TICKERS = new Set(['BABA', 'PDD', 'JD', 'BIDU', 'NIO', 'LI', 'XPEV', 'BILI', 'NTES', 'TCEHY', 'TCOM', 'FUTU', 'TME', 'BEKE', 'ZTO', 'YMM', 'VIPS', 'TAL', 'EDU', 'HTHT', 'FXI', 'KWEB', 'MCHI'])
/** Least Uniswap v3 liquidity for a stock to count as buyable on PURL. */
export const MIN_BUY_LIQ = 5_000
