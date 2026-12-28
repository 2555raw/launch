// Swaps through Uniswap's own SwapRouter02 and QuoterV2 on Robinhood Chain (addresses from Uniswap's sdk-core).
// PURL only builds the call; the wallet signs it.
import { encodeFunctionData, encodePacked, parseAbi, type Address, type Hex } from 'viem'
import { ETH_USDG_POOL, USDG, WETH, poolAbi, publicClient, sameAddr } from './chain'
import type { PoolRow } from './types'

export const SWAP_ROUTER = '0xcaf681a66d020601342297493863e78c959e5cb2' as Address
export const QUOTER = '0x33e885ed0ec9bf04ecfb19341582aadcb4c8a9e7' as Address
const ADDRESS_THIS = '0x0000000000000000000000000000000000000002' as Address

const quoterAbi = parseAbi([
  'function quoteExactInput(bytes path, uint256 amountIn) returns (uint256 amountOut, uint160[] sqrtPriceX96AfterList, uint32[] initializedTicksCrossedList, uint256 gasEstimate)',
])
const routerAbi = parseAbi([
  'function exactInput((bytes path, address recipient, uint256 amountIn, uint256 amountOutMinimum)) payable returns (uint256)',
  'function unwrapWETH9(uint256 amountMinimum, address recipient) payable',
  'function multicall(uint256 deadline, bytes[] data) payable returns (bytes[])',
])

export type Leg = { pool: Address; fee: number }
export type Route = { tokens: Address[]; legs: Leg[] }
export type Quote = { route: Route; amountOut: bigint }

const feeCache = new Map<string, number>()
async function feesOf(pools: Address[]) {
  const need = pools.filter((p) => !feeCache.has(p.toLowerCase()))
  if (need.length) {
    const r = await publicClient.multicall({ contracts: need.map((address) => ({ address, abi: poolAbi, functionName: 'fee' as const })), allowFailure: true })
    r.forEach((x, i) => x.status === 'success' && feeCache.set(need[i].toLowerCase(), Number(x.result)))
  }
}

/** Every one- and two-hop path from tokenIn to tokenOut over the listed Uniswap v3 pools (through WETH or USDG). */
export async function findRoutes(tokenIn: Address, tokenOut: Address, pools: PoolRow[]): Promise<Route[]> {
  const uni = pools.filter((p) => p.isUniV3)
  const has = (p: PoolRow, a: Address) => sameAddr(p.base, a) || sameAddr(p.quote, a)
  const between = (a: Address, b: Address) => uni.filter((p) => has(p, a) && has(p, b)).sort((x, y) => y.liquidityUsd - x.liquidityUsd).slice(0, 3)
  const ethUsdg: PoolRow = { address: ETH_USDG_POOL, base: WETH.address, quote: USDG.address, isUniV3: true, liquidityUsd: 1e9 } as PoolRow
  const pairs = (a: Address, b: Address) => {
    const l = between(a, b)
    const both = [a, b].every((t) => sameAddr(t, WETH.address) || sameAddr(t, USDG.address))
    return both && !l.some((p) => sameAddr(p.address, ETH_USDG_POOL)) ? [ethUsdg, ...l] : l
  }
  const out: { tokens: Address[]; pools: PoolRow[] }[] = []
  for (const p of pairs(tokenIn, tokenOut)) out.push({ tokens: [tokenIn, tokenOut], pools: [p] })
  for (const mid of [WETH.address, USDG.address]) {
    if (sameAddr(mid, tokenIn) || sameAddr(mid, tokenOut)) continue
    const a = pairs(tokenIn, mid).slice(0, 2), b = pairs(mid, tokenOut).slice(0, 2)
    for (const x of a) for (const y of b) out.push({ tokens: [tokenIn, mid, tokenOut], pools: [x, y] })
  }
  await feesOf(out.flatMap((r) => r.pools.map((p) => p.address as Address)))
  return out
    .map((r) => ({ tokens: r.tokens, legs: r.pools.map((p) => ({ pool: p.address as Address, fee: feeCache.get(p.address.toLowerCase()) ?? -1 })) }))
    .filter((r) => r.legs.every((l) => l.fee >= 0))
}

export function encodePath(r: Route): Hex {
  const types: ('address' | 'uint24')[] = []
  const vals: (Address | number)[] = []
  r.tokens.forEach((t, i) => {
    types.push('address'), vals.push(t)
    if (i < r.legs.length) types.push('uint24'), vals.push(r.legs[i].fee)
  })
  return encodePacked(types, vals)
}

/** Quotes every route on chain and returns the one that pays out most. */
export async function bestQuote(routes: Route[], amountIn: bigint): Promise<Quote | null> {
  if (!routes.length || amountIn <= 0n) return null
  const res = await Promise.all(
    routes.map((route) =>
      publicClient
        .simulateContract({ address: QUOTER, abi: quoterAbi, functionName: 'quoteExactInput', args: [encodePath(route), amountIn] })
        .then((r) => ({ route, amountOut: r.result[0] as bigint }))
        .catch(() => null),
    ),
  )
  return res.filter((x): x is Quote => !!x).sort((a, b) => (b.amountOut > a.amountOut ? 1 : -1))[0] ?? null
}

/** The router call: native ETH in is wrapped by the router, native ETH out is unwrapped to the wallet. */
export function buildSwap(q: Quote, amountIn: bigint, minOut: bigint, account: Address, ethIn: boolean, ethOut: boolean) {
  const path = encodePath(q.route)
  const swap = encodeFunctionData({ abi: routerAbi, functionName: 'exactInput', args: [{ path, recipient: ethOut ? ADDRESS_THIS : account, amountIn, amountOutMinimum: minOut }] })
  const calls: Hex[] = [swap]
  if (ethOut) calls.push(encodeFunctionData({ abi: routerAbi, functionName: 'unwrapWETH9', args: [minOut, account] }))
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 600)
  return { to: SWAP_ROUTER, data: encodeFunctionData({ abi: routerAbi, functionName: 'multicall', args: [deadline, calls] }), value: ethIn ? amountIn : 0n }
}
