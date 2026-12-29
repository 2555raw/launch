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

/** The official Robinhood stock tokens on Robinhood Chain ('… • Robinhood Token'). */
export const ROBINHOOD_TOKENS = [
  '0xaf3d76f1834a1d425780943c99ea8a608f8a93f9', '0x86923f96303d656e4aa86d9d42d1e57ad2023fdc', '0x12f190a9f9d7d37a250758b26824b97ce941bf54',
  '0xbbb6c29bcc3a1028a2b54310df73f4f7a3bcb373', '0x6330d8c3178a418788df01a47479c0ce7ccf450b', '0xdf0992e440dd0be65bd8439b609d6d4366bf1cb5',
  '0x5f10a1c971b69e47e059e1dc91901b59b3fb49c3', '0x2e0847e8910a9732eb3fb1bb4b70a580adad4fe3', '0xccee82fe024c36fa15e1005ede3e9e4787e23d09',
  '0xc72b96e0e48ecd4dc75e1e45396e26300bc39681', '0xc0d6457c16cc70d6790dd43521c899c87ce02f35', '0xe93237c50d904957cf27e7b1133b510c669c2e74',
  '0xec262a75e413fafd0df80480274532c79d42da09', '0xff080c8ce2e5feadaca0da81314ae59d232d4afd', '0xd0601ce157db5bdc3162bbac2a2c8af5320d9eec',
  '0x894e1ec2d74ffe5aef8dc8a9e84686accb964f2a', '0xd5f3879160bc7c32ebb4dc785f8a4f505888de68', '0x411efb0e7f985935daec3d4c3ebaea0d0ad7d89f',
  '0x4a0e65a3eccec6dbe60ae065f2e7bb85fae35eea', '0x117cc2133c37b721f49de2a7a74833232b3b4c0c', '0x322f0929c4625ed5bad873c95208d54e1c003b2d',
  '0xa30fa36db767ad9ed3f7a60fc79526fb4d56d344', '0x05a3d1cd21d0c88145e82600e62e7e496e0f222b', '0xc9a981fee1f9dec688bb123ccdecc63d0debfc4e',
  '0x43b07d15ce533bec5476d70c22a78a1b2b662155', '0x822cc93ffd030293e9842c30bbd678f530701867', '0x941ae714ec6d8130c7b75d67160ca08f1e7d11dd',
  '0x1b0e319c6a659f002271b69db8a7df2f911c153e', '0xe0444ef8bf4ed74f74fd73686e2ddf4c1c5591e8', '0x05b37fb53a299a1b874a619e1c4c404d52c36f4c',
  '0xb90a19ff0af67f7779aff50a882a9cff42446400', '0x58ffe4a942d3885baa22d7520691f611ef09e7aa', '0x5e81213613b6b86eab4c6c50d718d34359459786',
  '0xd917b029c761d264c6a312bbbcda868658ef86a6', '0x1d11f0496982706c5e14a514d4e79f2e6bde4516', '0xad25ac6c84d497db898fa1e8387bf6af3532a1c4',
]

/** US-listed Chinese companies (and China ETFs) that Robinhood tokenizes. */
export const CHINA_TICKERS = new Set(['BABA', 'PDD', 'JD', 'BIDU', 'NIO', 'LI', 'XPEV', 'BILI', 'NTES', 'TCEHY', 'TCOM', 'FUTU', 'TME', 'BEKE', 'ZTO', 'YMM', 'VIPS', 'TAL', 'EDU', 'HTHT', 'FXI', 'KWEB', 'MCHI'])
/** Least pool liquidity (Uniswap v3/v4 or Aerodrome) for a stock to count as buyable on PURL. */
export const MIN_BUY_LIQ = 5_000
