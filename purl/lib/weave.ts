// A weave: one deposit split into N single-sided Uniswap v3 positions laid side by side in price.
// Steps above the current price hold token0 and sell it as price rises through them; steps below
// hold token1 and buy token0 as price falls. Out-of-range single-sided mints need no slippage
// bound: if price moves into a step before the transaction lands, that mint reverts instead.
import { encodeFunctionData, type Address } from 'viem'
import { POSITION_MANAGER, WETH, erc20Abi, poolAbi, positionManagerAbi, publicClient, sameAddr } from './chain'
import { LOG_BASE, tickToPrice } from './tickmath'

export type PoolInfo = {
  address: Address
  token0: { address: Address; symbol: string; decimals: number }
  token1: { address: Address; symbol: string; decimals: number }
  fee: number
  spacing: number
  tick: number
  sqrtPriceX96: bigint
  liquidity: bigint
}

export async function loadPool(address: Address): Promise<PoolInfo> {
  const [t0, t1, fee, spacing, slot0, liquidity] = await publicClient.multicall({
    allowFailure: false,
    contracts: [
      { address, abi: poolAbi, functionName: 'token0' },
      { address, abi: poolAbi, functionName: 'token1' },
      { address, abi: poolAbi, functionName: 'fee' },
      { address, abi: poolAbi, functionName: 'tickSpacing' },
      { address, abi: poolAbi, functionName: 'slot0' },
      { address, abi: poolAbi, functionName: 'liquidity' },
    ],
  })
  const meta = await publicClient.multicall({
    allowFailure: false,
    contracts: [
      { address: t0 as Address, abi: erc20Abi, functionName: 'symbol' },
      { address: t0 as Address, abi: erc20Abi, functionName: 'decimals' },
      { address: t1 as Address, abi: erc20Abi, functionName: 'symbol' },
      { address: t1 as Address, abi: erc20Abi, functionName: 'decimals' },
    ],
  })
  const s0 = slot0 as readonly [bigint, number, ...unknown[]]
  return {
    address,
    token0: { address: t0 as Address, symbol: String(meta[0]), decimals: Number(meta[1]) },
    token1: { address: t1 as Address, symbol: String(meta[2]), decimals: Number(meta[3]) },
    fee: Number(fee),
    spacing: Number(spacing),
    tick: Number(s0[1]),
    sqrtPriceX96: s0[0],
    liquidity: liquidity as bigint,
  }
}

export type Side = 'sell' | 'buy'
export type Shape = 'even' | 'near' | 'far'
export type Step = { tickLower: number; tickUpper: number; amount: bigint; priceA: number; priceB: number }

/** Which token is the "base" the user thinks in: the non-major one, else WETH. */
export function baseIsToken0(p: PoolInfo) {
  const majors = (a: string) => sameAddr(a, WETH.address) || /^(USDG|USDC|USDT|WETH)$/i.test(a)
  const m0 = majors(p.token0.address) || /^(USDG|USDC|USDT)$/i.test(p.token0.symbol)
  const m1 = majors(p.token1.address) || /^(USDG|USDC|USDT)$/i.test(p.token1.symbol)
  if (m0 && !m1) return false
  if (m1 && !m0) return true
  // ETH against a dollar: ETH is the base
  if (/USD/i.test(p.token1.symbol)) return true
  if (/USD/i.test(p.token0.symbol)) return false
  return true
}

/** Price of the base token in the quote token at a tick. */
export function basePriceAt(p: PoolInfo, tick: number) {
  const px = tickToPrice(tick, p.token0.decimals, p.token1.decimals)
  return baseIsToken0(p) ? px : 1 / px
}

export function depositToken(p: PoolInfo, side: Side) {
  const b0 = baseIsToken0(p)
  // selling the base as its price rises, or buying it as its price falls
  const holdsToken0 = (side === 'sell') === b0
  return holdsToken0 ? { which: 0 as const, token: p.token0, above: true } : { which: 1 as const, token: p.token1, above: false }
}

export function planWeave(p: PoolInfo, side: Side, total: bigint, steps: number, rangePct: number, gapPct: number, shape: Shape): Step[] {
  const s = p.spacing
  const { above } = depositToken(p, side)
  const cur = p.tick
  const span = Math.log(1 + rangePct / 100) / LOG_BASE
  const gap = Math.log(1 + gapPct / 100) / LOG_BASE
  let lo: number, hi: number
  if (above) {
    lo = Math.floor(cur / s) * s + s + Math.ceil(gap / s) * s
    hi = Math.max(lo + s, Math.ceil((cur + span) / s) * s)
  } else {
    hi = Math.floor(cur / s) * s - Math.ceil(gap / s) * s
    lo = Math.min(hi - s, Math.floor((cur - span) / s) * s)
  }
  const units = (hi - lo) / s
  const n = Math.max(1, Math.min(steps, units))
  const bounds: number[] = []
  for (let i = 0; i <= n; i++) bounds.push(lo + Math.round((units * i) / n) * s)

  // weights, ordered from nearest the price to farthest
  const raw = Array.from({ length: n }, (_, i) => (shape === 'even' ? 1 : shape === 'near' ? n - i : i + 1))
  const sum = raw.reduce((a, b) => a + b, 0)
  const near = above ? raw : [...raw].reverse() // bounds run low→high; below, the nearest step is the last
  const out: Step[] = []
  let used = 0n
  for (let i = 0; i < n; i++) {
    const amt = i === n - 1 ? total - used : (total * BigInt(Math.round(near[i] * 1e6))) / BigInt(Math.round(sum * 1e6))
    used += amt
    const a = basePriceAt(p, bounds[i])
    const b = basePriceAt(p, bounds[i + 1])
    out.push({ tickLower: bounds[i], tickUpper: bounds[i + 1], amount: amt, priceA: Math.min(a, b), priceB: Math.max(a, b) })
  }
  return out.filter((x) => x.amount > 0n)
}

export function buildMintCalls(p: PoolInfo, side: Side, steps: Step[], recipient: Address, useNativeEth: boolean) {
  const { which } = depositToken(p, side)
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 20 * 60)
  const data = steps.map((st) =>
    encodeFunctionData({
      abi: positionManagerAbi,
      functionName: 'mint',
      args: [
        {
          token0: p.token0.address,
          token1: p.token1.address,
          fee: p.fee,
          tickLower: st.tickLower,
          tickUpper: st.tickUpper,
          amount0Desired: which === 0 ? st.amount : 0n,
          amount1Desired: which === 1 ? st.amount : 0n,
          amount0Min: 0n,
          amount1Min: 0n,
          recipient,
          deadline,
        },
      ],
    }),
  )
  const total = steps.reduce((a, s) => a + s.amount, 0n)
  if (useNativeEth) data.push(encodeFunctionData({ abi: positionManagerAbi, functionName: 'refundETH' }))
  return {
    to: POSITION_MANAGER,
    data: encodeFunctionData({ abi: positionManagerAbi, functionName: 'multicall', args: [data] }),
    value: useNativeEth ? total : 0n,
  }
}
