import 'server-only'
// The market snapshot with each coin's price and 1h / 6h / 24h change read from PURL's own on-chain
// candles. GeckoTerminal still supplies the list of pools, names, volume and liquidity; when it is down
// the last snapshot is served and the prices on it keep moving with the chain.
import type { MarketSnapshot, Timeframe } from '../types'
import { WETH } from '../chain'
import { getMarket } from './gecko'
import { chainCandles, indexedPools } from './indexer'

let overlay: { at: number; data: Map<string, { price: number; change: Record<Timeframe, number | null>; spark: number[] }> } | null = null
let busy: Promise<void> | null = null

async function buildOverlay(m: MarketSnapshot) {
  const known = await indexedPools()
  const byAddr = new Map(m.pools.map((p) => [p.address.toLowerCase(), p]))
  const out = new Map<string, { price: number; change: Record<Timeframe, number | null>; spark: number[] }>()
  for (const c of m.coins) {
    const pool = c.pools
      .map((a) => byAddr.get(a.toLowerCase()))
      .filter((p) => p && known.has(p.address.toLowerCase()))
      .sort((a, b) => b!.liquidityUsd - a!.liquidityUsd)[0]
    if (!pool) continue
    const token = c.id === 'eth' ? WETH.address : c.id
    const r = await chainCandles(pool.address, token, 300, 12 * 25).catch(() => null)
    if (!r?.covered || !r.candles.length) continue
    const k = r.candles
    const now = k[k.length - 1].c
    // A sanity check against the other source: a wild mismatch means a pool we price wrongly.
    if (!(now > 0) || (c.priceUsd > 0 && Math.abs(now / c.priceUsd - 1) > 0.25)) continue
    const at = (sec: number) => {
      const t = Date.now() / 1000 - sec
      let v: number | null = null
      for (const x of k) if (x.t <= t) v = x.c
      return v
    }
    const chg = (sec: number) => {
      const then = at(sec)
      return then ? ((now - then) / then) * 100 : null
    }
    out.set(c.id, {
      price: now,
      change: { '1h': chg(3600), '6h': chg(6 * 3600), '24h': chg(24 * 3600) },
      spark: [at(24 * 3600), at(6 * 3600), at(3600), at(300), now].map((v) => v ?? now),
    })
  }
  overlay = { at: Date.now(), data: out }
}

export async function getLiveMarket(): Promise<MarketSnapshot> {
  const m = await getMarket()
  if (!overlay || Date.now() - overlay.at > 60_000) {
    busy ??= buildOverlay(m)
      .catch(() => {})
      .finally(() => (busy = null))
    if (!overlay) await busy
  }
  if (!overlay?.data.size) return m
  return {
    ...m,
    coins: m.coins.map((c) => {
      const o = overlay!.data.get(c.id)
      return o ? { ...c, priceUsd: o.price, change: { ...c.change, ...Object.fromEntries(Object.entries(o.change).filter(([, v]) => v != null)) }, spark: o.spark } : c
    }),
  }
}
