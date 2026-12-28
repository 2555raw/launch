'use client'
// Reads the connected wallet's Uniswap v3 position NFTs straight from the position manager, with
// the fees each one could collect right now (a simulated collect, signed by nobody).
import { useQuery } from '@tanstack/react-query'
import type { Address } from 'viem'
import { FACTORY, MAX_UINT128, POSITION_MANAGER, USDG, WETH, erc20Abi, factoryAbi, poolAbi, positionManagerAbi, publicClient, sameAddr } from './chain'
import { amountsInRange, tickToPrice } from './tickmath'
import type { MarketSnapshot } from './types'

export type Tok = { address: Address; symbol: string; decimals: number }
export type Position = {
  id: bigint
  pool: Address
  token0: Tok
  token1: Tok
  fee: number
  tickLower: number
  tickUpper: number
  liquidity: bigint
  tick: number
  amount0: number
  amount1: number
  fees0: number
  fees1: number
  inRange: boolean
  priceLower: number
  priceUpper: number
  priceNow: number
}

const tokCache = new Map<string, Tok>()
async function tokens(addrs: Address[]): Promise<Map<string, Tok>> {
  const need = [...new Set(addrs.map((a) => a.toLowerCase()))].filter((a) => !tokCache.has(a)) as Address[]
  if (need.length) {
    const res = await publicClient.multicall({
      contracts: need.flatMap((a) => [
        { address: a, abi: erc20Abi, functionName: 'symbol' as const },
        { address: a, abi: erc20Abi, functionName: 'decimals' as const },
      ]),
    })
    need.forEach((a, i) => {
      tokCache.set(a, { address: a, symbol: String(res[i * 2].result ?? '?'), decimals: Number(res[i * 2 + 1].result ?? 18) })
    })
  }
  return tokCache
}

export async function readPositions(owner: Address): Promise<Position[]> {
  const n = Number(await publicClient.readContract({ address: POSITION_MANAGER, abi: positionManagerAbi, functionName: 'balanceOf', args: [owner] }))
  if (!n) return []
  const count = Math.min(n, 200)
  const ids = (await publicClient.multicall({
    allowFailure: false,
    contracts: Array.from({ length: count }, (_, i) => ({ address: POSITION_MANAGER, abi: positionManagerAbi, functionName: 'tokenOfOwnerByIndex' as const, args: [owner, BigInt(i)] as const })),
  })) as bigint[]
  const raw = (await publicClient.multicall({
    allowFailure: false,
    contracts: ids.map((id) => ({ address: POSITION_MANAGER, abi: positionManagerAbi, functionName: 'positions' as const, args: [id] as const })),
  })) as readonly any[]

  const keys = [...new Set(raw.map((p) => `${p[2]}:${p[3]}:${p[4]}`))]
  const pools = (await publicClient.multicall({
    allowFailure: false,
    contracts: keys.map((k) => {
      const [a, b, f] = k.split(':')
      return { address: FACTORY, abi: factoryAbi, functionName: 'getPool' as const, args: [a as Address, b as Address, Number(f)] as const }
    }),
  })) as Address[]
  const slots = await publicClient.multicall({ contracts: pools.map((p) => ({ address: p, abi: poolAbi, functionName: 'slot0' as const })) })
  const poolOf = new Map(keys.map((k, i) => [k, { address: pools[i], slot: slots[i].result as readonly any[] | undefined }]))
  const tk = await tokens(raw.flatMap((p) => [p[2], p[3]]))

  const fees = await Promise.all(
    ids.map((id) =>
      publicClient
        .simulateContract({ address: POSITION_MANAGER, abi: positionManagerAbi, functionName: 'collect', args: [{ tokenId: id, recipient: owner, amount0Max: MAX_UINT128, amount1Max: MAX_UINT128 }], account: owner })
        .then((r) => r.result as readonly [bigint, bigint])
        .catch(() => [0n, 0n] as const),
    ),
  )

  return raw.map((p, i) => {
    const key = `${p[2]}:${p[3]}:${p[4]}`
    const pool = poolOf.get(key)!
    const t0 = tk.get(String(p[2]).toLowerCase())!
    const t1 = tk.get(String(p[3]).toLowerCase())!
    const sqrtX96 = pool.slot ? (pool.slot[0] as bigint) : 0n
    const tick = pool.slot ? Number(pool.slot[1]) : 0
    const sp = Number(sqrtX96) / 2 ** 96
    const L = Number(p[7] as bigint)
    const am = amountsInRange(L, Number(p[5]), Number(p[6]), sp)
    return {
      id: ids[i],
      pool: pool.address,
      token0: t0,
      token1: t1,
      fee: Number(p[4]),
      tickLower: Number(p[5]),
      tickUpper: Number(p[6]),
      liquidity: p[7] as bigint,
      tick,
      amount0: am.a0 / 10 ** t0.decimals,
      amount1: am.a1 / 10 ** t1.decimals,
      fees0: Number(fees[i][0]) / 10 ** t0.decimals,
      fees1: Number(fees[i][1]) / 10 ** t1.decimals,
      inRange: tick >= Number(p[5]) && tick < Number(p[6]),
      priceLower: tickToPrice(Number(p[5]), t0.decimals, t1.decimals),
      priceUpper: tickToPrice(Number(p[6]), t0.decimals, t1.decimals),
      priceNow: sp * sp * 10 ** (t0.decimals - t1.decimals),
    }
  })
}

export const usePositions = (owner: Address | null) =>
  useQuery({ queryKey: ['positions', owner], queryFn: () => readPositions(owner!), enabled: !!owner, refetchInterval: 30_000 })

/** USD value of a token amount, from the market snapshot. */
export function usdPrice(addr: string, m?: MarketSnapshot): number {
  if (sameAddr(addr, USDG.address)) return 1
  if (!m) return 0
  if (sameAddr(addr, WETH.address)) return m.ethUsd
  return m.coins.find((c) => sameAddr(c.id, addr))?.priceUsd ?? 0
}

export function positionUsd(p: Position, m?: MarketSnapshot) {
  const u0 = usdPrice(p.token0.address, m)
  const u1 = usdPrice(p.token1.address, m)
  return { value: p.amount0 * u0 + p.amount1 * u1, fees: p.fees0 * u0 + p.fees1 * u1, priced: !!(u0 || !p.amount0) && !!(u1 || !p.amount1) }
}

const isQuote = (t: Tok) => sameAddr(t.address, USDG.address) || /^(USDG|USDC|USDT)$/i.test(t.symbol)
/** Show prices as "base in quote" (ANT in USDG, not USDG in ANT). */
export function orient(p: Position) {
  const flip = (isQuote(p.token0) && !isQuote(p.token1)) || (sameAddr(p.token0.address, WETH.address) && !isQuote(p.token1) && !sameAddr(p.token1.address, WETH.address))
  return flip
    ? { flip, base: p.token1, quote: p.token0, lower: 1 / p.priceUpper, upper: 1 / p.priceLower, now: 1 / p.priceNow }
    : { flip, base: p.token0, quote: p.token1, lower: p.priceLower, upper: p.priceUpper, now: p.priceNow }
}
