// Uniswap v3 price math in floating point. Display and planning only: the contracts do the exact
// integer maths when a position is minted or removed.
export const LOG_BASE = Math.log(1.0001)

export const tickToRawPrice = (tick: number) => Math.exp(tick * LOG_BASE)
export const rawPriceToTick = (p: number) => Math.log(p) / LOG_BASE
export const sqrtAtTick = (tick: number) => Math.exp((tick * LOG_BASE) / 2)

/** Price of token0 counted in token1, in human units. */
export const tickToPrice = (tick: number, dec0: number, dec1: number) => tickToRawPrice(tick) * 10 ** (dec0 - dec1)
export const priceToTick = (price: number, dec0: number, dec1: number) => rawPriceToTick(price / 10 ** (dec0 - dec1))

export const floorTick = (t: number, s: number) => Math.floor(t / s) * s
export const ceilTick = (t: number, s: number) => Math.ceil(t / s) * s

/** Raw token amounts held by liquidity L between ticks lo and hi, with the pool at sqrt price sp. */
export function amountsInRange(L: number, lo: number, hi: number, sp: number) {
  const sa = sqrtAtTick(lo)
  const sb = sqrtAtTick(hi)
  if (sp <= sa) return { a0: L * (1 / sa - 1 / sb), a1: 0 }
  if (sp >= sb) return { a0: 0, a1: L * (sb - sa) }
  return { a0: L * (1 / sp - 1 / sb), a1: L * (sp - sa) }
}

/** Liquidity for a single-sided amount: token0 above the price, token1 below. */
export function liquidityForAmount0(a0: number, lo: number, hi: number) {
  const sa = sqrtAtTick(lo), sb = sqrtAtTick(hi)
  return a0 / (1 / sa - 1 / sb)
}
export function liquidityForAmount1(a1: number, lo: number, hi: number) {
  const sa = sqrtAtTick(lo), sb = sqrtAtTick(hi)
  return a1 / (sb - sa)
}

export function sqrtPriceX96ToTick(sqrtPriceX96: bigint) {
  const sp = Number(sqrtPriceX96) / 2 ** 96
  return (2 * Math.log(sp)) / LOG_BASE
}
