import 'server-only'
// Reads every swap of the pools PURL charts straight from Robinhood Chain and keeps them as
// one-minute candles in Postgres. GeckoTerminal is only the fallback while history fills in.
//
// Limits of the public RPC shape the design: eth_getLogs spans at most 100k blocks with several
// addresses and 500k with one, logs carry no timestamp, and old state can't be read. So swaps are
// stored as raw prices (token1 per token0) and converted to USD only when a chart is asked for,
// from the ETH/USDG and SPY/USDG candles kept the same way.
import { createPublicClient, decodeEventLog, http, parseAbi, parseAbiItem, type Address, type Hex } from 'viem'
import { ETH_USDG_POOL, RPC_URL, USDG, WETH, robinhood } from '../chain'
import { q, hasDb } from './db'
import { getMarket } from './gecko'

const client = createPublicClient({ chain: robinhood, transport: http(RPC_URL, { retryCount: 3, retryDelay: 2500 }) })
const POOL_MANAGER = '0x8366a39CC670B4001A1121B8F6A443A643e40951' as Address
const V4_PM = '0x58daec3116aae6d93017baaea7749052e8a04fa7' as Address
const SPY = '0x117cc2133c37b721f49de2a7a74833232b3b4c0c'
const NATIVE = '0x0000000000000000000000000000000000000000'
const DAY_BLOCKS = 660_000n // ~0.131 s a block
const HISTORY = 30n * DAY_BLOCKS
const MULTI_SPAN = 100_000n
const SINGLE_SPAN = 500_000n
const TS_STEP = 25_000n // one block header every ~55 minutes; swap times are interpolated between them

const V3_SWAP = parseAbiItem('event Swap(address indexed sender, address indexed recipient, int256 amount0, int256 amount1, uint160 sqrtPriceX96, uint128 liquidity, int24 tick)')
const V4_SWAP = parseAbiItem('event Swap(bytes32 indexed id, address indexed sender, int128 amount0, int128 amount1, uint160 sqrtPriceX96, uint128 liquidity, int24 tick, uint24 fee)')
const poolAbi = parseAbi(['function token0() view returns (address)', 'function token1() view returns (address)'])
const decAbi = parseAbi(['function decimals() view returns (uint8)'])
const pmAbi = parseAbi(['function poolKeys(bytes25) view returns (address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks)'])
const DEX_KIND: Record<string, 'v3' | 'v4'> = { 'uniswap-v3-robinhood': 'v3', 'aero-slipstream-robinhood': 'v3', 'uniswap-v4-robinhood': 'v4' }

type PoolInfo = { pool: string; kind: 'v3' | 'v4'; token0: string; token1: string; dec0: number; dec1: number; lo: bigint; hi: bigint }

let migrated: Promise<void> | null = null
function migrate() {
  if (!migrated)
    migrated = q(`
      create table if not exists chain_pools (
        pool text primary key, kind text not null, token0 text not null, token1 text not null,
        dec0 int not null, dec1 int not null, lo bigint not null, hi bigint not null, liq double precision not null default 0
      );
      create table if not exists candles (
        pool text not null, t bigint not null,
        o double precision not null, h double precision not null, l double precision not null, c double precision not null,
        v0 double precision not null default 0, v1 double precision not null default 0, n int not null default 0,
        fi bigint not null, li bigint not null,
        primary key (pool, t)
      );
      create table if not exists block_ts (b bigint primary key, ts bigint not null);
    `).then(() => undefined)
  return migrated
}

// ---------- block times ----------

const tsCache = new Map<bigint, number>()
async function loadTimes(from: bigint, to: bigint) {
  const marks: bigint[] = []
  for (let b = (from / TS_STEP) * TS_STEP; b <= to + TS_STEP; b += TS_STEP) marks.push(b)
  const missing = marks.filter((b) => !tsCache.has(b))
  if (missing.length) {
    const rows = await q<{ b: string; ts: string }>('select b, ts from block_ts where b = any($1::bigint[])', [missing.map(String)])
    for (const r of rows) tsCache.set(BigInt(r.b), Number(r.ts))
  }
  const head = await headBlock()
  const need = marks.filter((b) => !tsCache.has(b) && b <= head)
  // One at a time and spaced out: the public RPC rate-limits bursts.
  for (const b of need) {
    const blk = await client.getBlock({ blockNumber: b })
    tsCache.set(b, Number(blk.timestamp))
    await q('insert into block_ts (b, ts) values ($1, $2) on conflict do nothing', [String(b), String(blk.timestamp)])
    await new Promise((r) => setTimeout(r, 150))
  }
}
function timeOf(b: bigint, headTs: number, head: bigint) {
  const a = (b / TS_STEP) * TS_STEP
  const ta = tsCache.get(a)
  const tb = tsCache.get(a + TS_STEP)
  if (ta == null) return headTs - Number(head - b) * 0.131
  if (tb == null) return ta + Number(b - a) * 0.131
  return ta + ((tb - ta) * Number(b - a)) / Number(TS_STEP)
}

let headCache = { at: 0, b: 0n, ts: 0 }
async function headBlock() {
  if (Date.now() - headCache.at > 3_000) {
    const blk = await client.getBlock()
    headCache = { at: Date.now(), b: blk.number - 2n, ts: Number(blk.timestamp) }
  }
  return headCache.b
}

// ---------- pools ----------

async function registerPools() {
  const m = await getMarket()
  const known = new Set((await q<{ pool: string }>('select pool from chain_pools')).map((r) => r.pool))
  const fresh = m.pools.filter((p) => DEX_KIND[p.dex] && !known.has(p.address.toLowerCase()))
  // Keep each pool's liquidity current, so history fills in the order that matters most.
  for (const p of m.pools) if (known.has(p.address.toLowerCase())) await q('update chain_pools set liq = $2 where pool = $1', [p.address.toLowerCase(), p.liquidityUsd])
  if (!fresh.length) return
  const head = await headBlock()
  for (const p of fresh) {
    const kind = DEX_KIND[p.dex]
    try {
      let t0: string, t1: string
      if (kind === 'v4') {
        const k = await client.readContract({ address: V4_PM, abi: pmAbi, functionName: 'poolKeys', args: [p.address.slice(0, 52) as Hex] })
        ;[t0, t1] = [k[0], k[1]]
        if (t0.toLowerCase() === t1.toLowerCase()) continue
      } else {
        ;[t0, t1] = await Promise.all([
          client.readContract({ address: p.address as Address, abi: poolAbi, functionName: 'token0' }),
          client.readContract({ address: p.address as Address, abi: poolAbi, functionName: 'token1' }),
        ])
      }
      const dec = (a: string) => (a.toLowerCase() === NATIVE ? Promise.resolve(18) : client.readContract({ address: a as Address, abi: decAbi, functionName: 'decimals' }).then(Number))
      const [d0, d1] = await Promise.all([dec(t0), dec(t1)])
      await q('insert into chain_pools (pool, kind, token0, token1, dec0, dec1, lo, hi, liq) values ($1,$2,$3,$4,$5,$6,$7,$7,$8) on conflict do nothing', [
        p.address.toLowerCase(),
        kind,
        t0.toLowerCase(),
        t1.toLowerCase(),
        d0,
        d1,
        String(head),
        p.liquidityUsd,
      ])
    } catch {}
  }
}

async function pools(): Promise<PoolInfo[]> {
  const rows = await q<any>('select * from chain_pools order by liq desc')
  return rows.map((r) => ({ ...r, lo: BigInt(r.lo), hi: BigInt(r.hi) }))
}

// ---------- ingest ----------

type Swap = { pool: string; b: bigint; idx: number; sqrt: bigint; a0: bigint; a1: bigint }

/** Same query, halved again and again while the RPC says it matches more than 10,000 logs. */
async function fetchSwaps(list: PoolInfo[], from: bigint, to: bigint): Promise<Swap[]> {
  try {
    return await fetchOnce(list, from, to)
  } catch (e) {
    if (to > from && /exceeds limit/i.test(String((e as any)?.details ?? (e as Error)?.message))) {
      const mid = (from + to) / 2n
      return [...(await fetchSwaps(list, from, mid)), ...(await fetchSwaps(list, mid + 1n, to))]
    }
    throw e
  }
}

async function fetchOnce(list: PoolInfo[], from: bigint, to: bigint): Promise<Swap[]> {
  const v3 = list.filter((p) => p.kind === 'v3').map((p) => p.pool as Address)
  const v4 = list.filter((p) => p.kind === 'v4').map((p) => p.pool as Hex)
  const out: Swap[] = []
  if (v3.length) {
    const logs = await client.getLogs({ address: v3.length === 1 ? v3[0] : v3, event: V3_SWAP, fromBlock: from, toBlock: to })
    for (const l of logs) out.push({ pool: l.address.toLowerCase(), b: l.blockNumber!, idx: l.logIndex!, sqrt: l.args.sqrtPriceX96!, a0: l.args.amount0!, a1: l.args.amount1! })
  }
  if (v4.length) {
    const logs = await client.getLogs({ address: POOL_MANAGER, event: V4_SWAP, args: { id: v4.length === 1 ? v4[0] : v4 }, fromBlock: from, toBlock: to })
    for (const l of logs) out.push({ pool: l.args.id!.toLowerCase(), b: l.blockNumber!, idx: l.logIndex!, sqrt: l.args.sqrtPriceX96!, a0: l.args.amount0!, a1: l.args.amount1! })
  }
  return out
}

async function store(swaps: Swap[], info: Map<string, PoolInfo>) {
  if (!swaps.length) return
  const lo = swaps.reduce((m, s) => (s.b < m ? s.b : m), swaps[0].b)
  const hi = swaps.reduce((m, s) => (s.b > m ? s.b : m), swaps[0].b)
  await loadTimes(lo, hi)
  const head = await headBlock()
  const buckets = new Map<string, { pool: string; t: number; o: number; h: number; l: number; c: number; v0: number; v1: number; n: number; fi: bigint; li: bigint }>()
  swaps.sort((a, b) => (a.b === b.b ? a.idx - b.idx : a.b < b.b ? -1 : 1))
  for (const s of swaps) {
    const p = info.get(s.pool)
    if (!p || s.sqrt === 0n) continue
    const r = Number(s.sqrt) / 2 ** 96
    const price = r * r * 10 ** (p.dec0 - p.dec1)
    if (!Number.isFinite(price) || price <= 0) continue
    const t = Math.floor(timeOf(s.b, headCache.ts, head) / 60) * 60
    const order = s.b * 100_000n + BigInt(s.idx)
    const v0 = Math.abs(Number(s.a0)) / 10 ** p.dec0
    const v1 = Math.abs(Number(s.a1)) / 10 ** p.dec1
    const k = `${s.pool}:${t}`
    const c = buckets.get(k)
    if (!c) buckets.set(k, { pool: s.pool, t, o: price, h: price, l: price, c: price, v0, v1, n: 1, fi: order, li: order })
    else {
      c.h = Math.max(c.h, price)
      c.l = Math.min(c.l, price)
      c.c = price
      c.v0 += v0
      c.v1 += v1
      c.n++
      c.li = order
    }
  }
  const rows = [...buckets.values()]
  for (let i = 0; i < rows.length; i += 500) {
    const part = rows.slice(i, i + 500)
    const col = <K extends keyof (typeof part)[0]>(k: K) => part.map((r) => String(r[k]))
    await q(
      `insert into candles (pool, t, o, h, l, c, v0, v1, n, fi, li)
       select * from unnest($1::text[], $2::bigint[], $3::float8[], $4::float8[], $5::float8[], $6::float8[], $7::float8[], $8::float8[], $9::int[], $10::bigint[], $11::bigint[])
       on conflict (pool, t) do update set
         o = case when excluded.fi < candles.fi then excluded.o else candles.o end,
         c = case when excluded.li > candles.li then excluded.c else candles.c end,
         h = greatest(candles.h, excluded.h), l = least(candles.l, excluded.l),
         v0 = candles.v0 + excluded.v0, v1 = candles.v1 + excluded.v1, n = candles.n + excluded.n,
         fi = least(candles.fi, excluded.fi), li = greatest(candles.li, excluded.li)`,
      [col('pool'), col('t'), col('o'), col('h'), col('l'), col('c'), col('v0'), col('v1'), col('n'), col('fi'), col('li')],
    )
  }
}

/** Brings every pool up to the chain head, in 100k-block steps, several pools per request. */
async function live() {
  const list = await pools()
  if (!list.length) return
  const head = await headBlock()
  const info = new Map(list.map((p) => [p.pool, p]))
  let from = list.reduce((m, p) => (p.hi < m ? p.hi : m), list[0].hi) + 1n
  while (from <= head) {
    const to = from + MULTI_SPAN - 1n < head ? from + MULTI_SPAN - 1n : head
    const swaps = (await fetchSwaps(list, from, to)).filter((s) => s.b > info.get(s.pool)!.hi)
    await store(swaps, info)
    await q('update chain_pools set hi = greatest(hi, $1)', [String(to)])
    for (const p of list) if (p.hi < to) p.hi = to
    from = to + 1n
  }
}

/** Fills one step of one pool's history, deepest pools first, back to 30 days. */
async function backfill(): Promise<boolean> {
  const head = await headBlock()
  const target = head - HISTORY
  const p = (await pools()).find((x) => x.lo > target)
  if (!p) return false
  const to = p.lo - 1n
  const from = to - SINGLE_SPAN + 1n > target ? to - SINGLE_SPAN + 1n : target
  const swaps = await fetchSwaps([p], from, to)
  await store(swaps, new Map([[p.pool, p]]))
  await q('update chain_pools set lo = least(lo, $2) where pool = $1', [p.pool, String(from)])
  return true
}

// ---------- the loop ----------

const g = globalThis as unknown as { __purlIndexer?: boolean }
export function startIndexer() {
  if (g.__purlIndexer || !hasDb() || process.env.NEXT_PHASE === 'phase-production-build') return
  g.__purlIndexer = true
  ;(async () => {
    await migrate()
    let lastLive = 0
    let lastPools = 0
    let backoff = 0
    for (;;) {
      try {
        if (Date.now() - lastPools > 300_000) {
          await registerPools().catch(() => {})
          lastPools = Date.now()
        }
        if (Date.now() - lastLive > 5_000) {
          await live()
          lastLive = Date.now()
        }
        const more = await backfill()
        backoff = 0
        await new Promise((r) => setTimeout(r, more ? 600 : 2_000))
      } catch (e) {
        console.error('[indexer]', String((e as any)?.details ?? (e as Error)?.message ?? e).split('\n')[0].slice(0, 300))
        backoff = Math.min(60_000, backoff ? backoff * 2 : 3_000)
        await new Promise((r) => setTimeout(r, backoff))
      }
    }
  })()
}

// ---------- reading ----------

type Row = { t: number; o: number; h: number; l: number; c: number; v0: number; v1: number }
export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number }

async function minuteRows(pool: string, from: number): Promise<Row[]> {
  const rows = await q<any>('select t, o, h, l, c, v0, v1 from candles where pool = $1 and t >= $2 order by t', [pool, from])
  return rows.map((r) => ({ t: Number(r.t), o: r.o, h: r.h, l: r.l, c: r.c, v0: r.v0, v1: r.v1 }))
}
function bucket(rows: Row[], sec: number): Row[] {
  const out: Row[] = []
  for (const r of rows) {
    const t = Math.floor(r.t / sec) * sec
    const last = out[out.length - 1]
    if (last && last.t === t) {
      last.h = Math.max(last.h, r.h)
      last.l = Math.min(last.l, r.l)
      last.c = r.c
      last.v0 += r.v0
      last.v1 += r.v1
    } else out.push({ ...r, t })
  }
  return out
}

const isEth = (a: string) => a === NATIVE || a === WETH.address.toLowerCase() || a === '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'
const isUsd = (a: string) => a === USDG.address.toLowerCase()

/** USD price series for a reference token (ETH or SPY), per bucket, carried forward through gaps. */
async function refSeries(token: string, from: number, sec: number): Promise<((t: number) => number | null) | null> {
  let pool: string | null = null
  let invert = false
  if (isEth(token)) pool = ETH_USDG_POOL.toLowerCase()
  else if (token === SPY) {
    const r = await q<any>(`select pool, token0 from chain_pools where (token0 = $1 and token1 = $2) or (token0 = $2 and token1 = $1) order by liq desc limit 1`, [SPY, USDG.address.toLowerCase()])
    if (!r[0]) return null
    pool = r[0].pool
    invert = r[0].token0 !== SPY
  } else return null
  const prior = await q<any>('select c from candles where pool = $1 and t < $2 order by t desc limit 1', [pool, from])
  const rows = bucket(await minuteRows(pool!, from), sec)
  const fix = (p: number) => (invert ? 1 / p : p)
  const start = prior[0] ? fix(prior[0].c) : rows[0] ? fix(rows[0].o) : null
  const map = new Map(rows.map((r) => [r.t, fix(r.c)]))
  const ts = rows.map((r) => r.t)
  return (t: number) => {
    if (map.has(t)) return map.get(t)!
    let lo = 0, hi = ts.length - 1, best = -1
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      if (ts[mid] <= t) (best = mid), (lo = mid + 1)
      else hi = mid - 1
    }
    return best >= 0 ? map.get(ts[best])! : start
  }
}

/**
 * Candles in USD for one token of a pool, from the chain. `covered` says whether the history
 * reaches back far enough for the window asked; a partial answer still has the recent candles.
 */
export async function chainCandles(poolAddr: string, sideToken: string, sec: number, limit: number): Promise<{ candles: Candle[]; covered: boolean } | null> {
  if (!hasDb()) return null
  await migrate()
  const pool = poolAddr.toLowerCase()
  const [p] = await q<any>('select * from chain_pools where pool = $1', [pool])
  if (!p) return null
  const now = Math.floor(Date.now() / 1000)
  const from = Math.floor((now - sec * limit) / sec) * sec
  const rows = bucket(await minuteRows(pool, from), sec)
  if (!rows.length) return { candles: [], covered: false }
  const t0 = p.token0 as string, t1 = p.token1 as string
  const want0 = sideToken.toLowerCase() === t0 || (isEth(sideToken.toLowerCase()) && isEth(t0))
  // USD per unit of token1 (price is token1 per token0), or of token0 when only that side is known.
  const usdOf = async (tok: string) => (isUsd(tok) ? () => 1 : await refSeries(tok, from, sec))
  const u1 = await usdOf(t1)
  const u0 = u1 ? null : await usdOf(t0)
  if (!u1 && !u0) return null
  const conv = (r: Row) => {
    const k1 = u1 ? u1(r.t) : null
    const k0 = u0 ? u0(r.t) : null
    const px = (x: number) => {
      // x = token1 per token0
      const p0 = k1 != null ? x * k1 : k0
      const p1 = k1 != null ? k1 : k0 != null ? k0 / x : null
      return want0 ? p0 : p1
    }
    const o = px(r.o), c = px(r.c), a = px(r.h), b = px(r.l)
    if (o == null || c == null || a == null || b == null) return null
    const vol = k1 != null ? r.v1 * k1 : k0 != null ? r.v0 * k0 : 0
    return { t: r.t, o, c, h: Math.max(a, b), l: Math.min(a, b), v: vol }
  }
  const candles = rows.map(conv).filter((x): x is Candle => !!x)
  const head = await headBlock()
  const coveredFrom = headCache.ts - Number(head - BigInt(p.lo)) * 0.131
  return { candles, covered: coveredFrom <= Math.max(from, now - 30 * 86_400) + sec }
}

let knownCache: { at: number; set: Set<string> } | null = null
/** Pools the indexer keeps. */
export async function indexedPools() {
  if (!hasDb()) return new Set<string>()
  if (!knownCache || Date.now() - knownCache.at > 60_000) {
    await migrate()
    knownCache = { at: Date.now(), set: new Set((await q<{ pool: string }>('select pool from chain_pools')).map((r) => r.pool)) }
  }
  return knownCache.set
}
