import 'server-only'
import type { Address } from 'viem'
import { FACTORY, USDG, WETH, erc20Abi, factoryAbi, poolAbi, publicClient, sameAddr } from '../chain'
import { amountsInRange, sqrtAtTick, LOG_BASE } from '../tickmath'
import type { DepthBucket, DepthSnapshot } from '../types'
import { getMarket } from './gecko'

const TTL = 60_000
const cache = new Map<string, { at: number; data: DepthSnapshot }>()
const inflight = new Map<string, Promise<DepthSnapshot>>()
const meta = new Map<string, { token0: any; token1: any; fee: number; tickSpacing: number }>()

async function poolMeta(pool: Address) {
  const hit = meta.get(pool.toLowerCase())
  if (hit) return hit
  const [t0, t1, fee, spacing, factory] = await publicClient.multicall({
    allowFailure: false,
    contracts: (['token0', 'token1', 'fee', 'tickSpacing', 'factory'] as const).map((f) => ({ address: pool, abi: poolAbi, functionName: f })),
  })
  if (!sameAddr(factory as string, FACTORY)) throw new Error('not a Uniswap v3 pool on this chain')
  const real = await publicClient.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'getPool', args: [t0 as Address, t1 as Address, Number(fee)] })
  if (!sameAddr(real, pool)) throw new Error('pool is not registered with the factory')
  const tok = async (a: Address) => {
    const [symbol, decimals] = await publicClient.multicall({
      allowFailure: false,
      contracts: [
        { address: a, abi: erc20Abi, functionName: 'symbol' },
        { address: a, abi: erc20Abi, functionName: 'decimals' },
      ],
    })
    return { address: a, symbol: String(symbol), decimals: Number(decimals) }
  }
  const m = { token0: await tok(t0 as Address), token1: await tok(t1 as Address), fee: Number(fee), tickSpacing: Number(spacing) }
  meta.set(pool.toLowerCase(), m)
  return m
}

/** USD price for a token, from the market snapshot (majors are priced directly). */
async function usdOf(addr: string): Promise<number> {
  if (sameAddr(addr, USDG.address)) return 1
  const m = await getMarket().catch(() => null)
  if (!m) return 0
  if (sameAddr(addr, WETH.address)) return m.ethUsd
  return m.coins.find((c) => sameAddr(c.id, addr))?.priceUsd ?? 0
}

async function build(pool: Address, range: number, n: number): Promise<DepthSnapshot> {
  const m = await poolMeta(pool)
  const [slot0, L, block] = await Promise.all([
    publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'slot0' }),
    publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'liquidity' }),
    publicClient.getBlockNumber(),
  ])
  const tick = Number(slot0[1])
  const sp = Number(slot0[0]) / 2 ** 96
  const s = m.tickSpacing
  const span = Math.log(1 + range / 100) / LOG_BASE
  const loTick = Math.floor((tick - span) / s) * s
  const hiTick = Math.ceil((tick + span) / s) * s

  // Initialised ticks in range, from the bitmap.
  const wLo = Math.floor(loTick / s) >> 8
  const wHi = Math.floor(hiTick / s) >> 8
  const words: number[] = []
  for (let w = wLo; w <= wHi; w++) words.push(w)
  const bitmaps = await publicClient.multicall({
    allowFailure: false,
    contracts: words.map((w) => ({ address: pool, abi: poolAbi, functionName: 'tickBitmap' as const, args: [w] as const })),
  })
  const initTicks: number[] = []
  bitmaps.forEach((bm, i) => {
    let b = bm as bigint
    if (b === 0n) return
    for (let bit = 0; bit < 256; bit++) {
      if ((b >> BigInt(bit)) & 1n) {
        const t = ((words[i] << 8) + bit) * s
        if (t >= loTick && t <= hiTick) initTicks.push(t)
      }
    }
  })
  const nets = new Map<number, number>()
  for (let i = 0; i < initTicks.length; i += 400) {
    const chunk = initTicks.slice(i, i + 400)
    const res = await publicClient.multicall({
      allowFailure: false,
      contracts: chunk.map((t) => ({ address: pool, abi: poolAbi, functionName: 'ticks' as const, args: [t] as const })),
    })
    res.forEach((r, j) => nets.set(chunk[j], Number((r as any)[1])))
  }

  // Liquidity segments: [from, to) with constant liquidity.
  const sorted = [...nets.keys()].sort((a, b) => a - b)
  const segs: { from: number; to: number; L: number }[] = []
  const Lnow = Number(L)
  // upward from the current tick
  {
    let cur = Lnow
    let from = tick
    for (const t of sorted.filter((t) => t > tick)) {
      segs.push({ from, to: t, L: cur })
      cur += nets.get(t)!
      from = t
    }
    segs.push({ from, to: hiTick, L: cur })
  }
  // downward
  {
    let cur = Lnow
    let to = tick
    for (const t of sorted.filter((t) => t <= tick).reverse()) {
      segs.push({ from: t, to, L: cur })
      cur -= nets.get(t)!
      to = t
    }
    segs.push({ from: loTick, to, L: cur })
  }

  const poolPrice = sp * sp * 10 ** (m.token0.decimals - m.token1.decimals)
  let [u0, u1] = await Promise.all([usdOf(m.token0.address), usdOf(m.token1.address)])
  // The pool itself prices one side from the other: prefer that over a second source.
  if (sameAddr(m.token1.address, USDG.address)) u0 = poolPrice
  else if (sameAddr(m.token0.address, USDG.address)) u1 = 1 / poolPrice
  else if (u0 && !u1) u1 = u0 / poolPrice
  else if (u1 && !u0) u0 = u1 * poolPrice
  const d0 = 10 ** m.token0.decimals
  const d1 = 10 ** m.token1.decimals
  const fullLo = tick - span
  const fullHi = tick + span
  const width = (fullHi - fullLo) / n
  const buckets: DepthBucket[] = []
  for (let i = 0; i < n; i++) {
    const bLo = fullLo + i * width
    const bHi = bLo + width
    let a0 = 0
    let a1 = 0
    for (const sg of segs) {
      const lo = Math.max(bLo, sg.from)
      const hi = Math.min(bHi, sg.to)
      if (hi <= lo || sg.L <= 0) continue
      const r = amountsInRange(sg.L, lo, hi, sp)
      a0 += r.a0
      a1 += r.a1
    }
    const amount0 = a0 / d0
    const amount1 = a1 / d1
    const side: DepthBucket['side'] = bHi <= tick ? 'below' : bLo >= tick ? 'above' : 'mixed'
    buckets.push({
      lo: Math.exp(bLo * LOG_BASE) * 10 ** (m.token0.decimals - m.token1.decimals),
      hi: Math.exp(bHi * LOG_BASE) * 10 ** (m.token0.decimals - m.token1.decimals),
      usd: amount0 * u0 + amount1 * u1,
      side,
      amount0,
      amount1,
    })
  }
  void sqrtAtTick
  return {
    pool,
    token0: m.token0,
    token1: m.token1,
    fee: m.fee,
    tickSpacing: s,
    tick,
    price: poolPrice,
    token0Usd: u0,
    token1Usd: u1,
    range,
    buckets,
    belowUsd: buckets.reduce((x, b) => x + (b.side === 'below' ? b.usd : b.side === 'mixed' ? b.amount1 * u1 : 0), 0),
    aboveUsd: buckets.reduce((x, b) => x + (b.side === 'above' ? b.usd : b.side === 'mixed' ? b.amount0 * u0 : 0), 0),
    block: Number(block),
    updatedAt: Date.now(),
  }
}

export async function getDepth(pool: Address, range: number, n: number): Promise<DepthSnapshot> {
  const key = `${pool.toLowerCase()}:${range}:${n}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL) return hit.data
  let p = inflight.get(key)
  if (!p) {
    p = build(pool, range, n)
      .then((data) => {
        cache.set(key, { at: Date.now(), data })
        return data
      })
      .catch((e) => {
        if (hit) return hit.data
        throw e
      })
      .finally(() => inflight.delete(key))
    inflight.set(key, p)
  }
  return p
}
