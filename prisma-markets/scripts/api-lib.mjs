// The Rodra API: the same reads the site makes in the browser, made by the server and served as JSON with a
// sixty-second cache. Nothing is stored; every call reads the chain again
// when the cache expires. Used by server.mjs.
import { createPublicClient, http, formatUnits, parseAbi } from 'viem'
import { readFileSync } from 'node:fs'
import { BSC_INDEX_FACTORY_ADDRESS, BSC_INDEX_ROUTER_ADDRESS } from './index-addresses.mjs'
import { contractsRegistry } from './contracts-registry.mjs'

const MULTICALL3 = '0xcA11bde05977b3631167028862bE2a173976CA11'
const CHAINS = {
  bsc: { id: 56, name: 'BNB Chain', rpc: process.env.BSC_RPC || 'https://bsc-rpc.publicnode.com', dex: 'pancake-v3', factory: '0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865', tiers: [100, 500, 2500, 10000], quote: { address: '0x55d398326f99059fF775485246999027B3197955', symbol: 'USDT', decimals: 18 }, dexscreener: 'bsc', explorer: 'https://bscscan.com', indexFactory: BSC_INDEX_FACTORY_ADDRESS, indexRouter: BSC_INDEX_ROUTER_ADDRESS, logWindow: 5_000n, lookback: 200_000n },
}
const clientFor = (ch) => createPublicClient({ chain: { id: ch.id, name: ch.name, nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [ch.rpc] } } }, transport: http(ch.rpc, { retryCount: 2, retryDelay: 800, timeout: 30_000 }) })
const factoryAbi = parseAbi(['function getPool(address,address,uint24) view returns (address)'])
const pcsPoolAbi = parseAbi(['function liquidity() view returns (uint128)', 'function slot0() view returns (uint160,int24,uint16,uint16,uint16,uint32,bool)', 'function fee() view returns (uint24)'])
const indexFactoryAbi = parseAbi(['function all() view returns (address[])'])
const indexAbi = parseAbi(['function name() view returns (string)', 'function symbol() view returns (string)', 'function totalSupply() view returns (uint256)', 'function maxSupply() view returns (uint256)', 'function components() view returns (address[] tokens,uint256[] units)'])
const lc = (a) => String(a).toLowerCase()
const isAddr = (a) => /^0x[0-9a-fA-F]{40}$/.test(String(a ?? ''))
const num = (v, d) => Number(formatUnits(v, d))
const json = (v) => JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'bigint' ? x.toString() : x)))

// The stock list the site uses, with each chain's tokens.
let assetsCache
export function assets() {
  if (!assetsCache) assetsCache = JSON.parse(readFileSync(new URL('../public/api/assets.json', import.meta.url), 'utf8')).assets.map((a) => ({ ...a, logo: publicLogo(a.logo) }))
  return assetsCache
}
// The snapshot stores logos as /api/img/<base64url of the original URL>, which only the site decodes; the API
// hands out the original URL instead so that anyone reading it gets a working link.
function publicLogo(u) {
  if (typeof u !== 'string' || !u.startsWith('/api/img/')) return u
  try { const s = u.slice('/api/img/'.length).replace(/-/g, '+').replace(/_/g, '/'); const out = Buffer.from(s, 'base64').toString('utf8'); return out.startsWith('ttps://') ? 'h' + out : out } catch { return u }
}
const stocksOn = (chainId) => { const seen = new Set(); const out = []; for (const a of assets()) for (const tk of a.tokens) { if (tk.chainId !== chainId || seen.has(lc(tk.address))) continue; seen.add(lc(tk.address)); out.push({ address: tk.address, symbol: tk.symbol, decimals: tk.decimals, ticker: a.ticker, name: a.name }) } return out }

async function market(chainKey, addresses) {
  const out = new Map()
  for (let i = 0; i < addresses.length; i += 30) {
    try { const r = await fetch(`https://api.dexscreener.com/latest/dex/pairs/${chainKey}/${addresses.slice(i, i + 30).join(',')}`); if (!r.ok) continue; const j = await r.json(); for (const p of j.pairs ?? []) out.set(lc(p.pairAddress), { priceUsd: Number(p.priceUsd ?? 0), liquidityUsd: p.liquidity?.usd ?? 0, volume24hUsd: p.volume?.h24 ?? 0, priceChange24h: Number(p.priceChange?.h24 ?? 0) }) } catch { /* onchain figures only */ }
  }
  return out
}
const sqrtToPrice = (sqrtP, dec0, dec1, stockIsToken0) => { const raw = (Number(sqrtP) / 2 ** 96) ** 2 * 10 ** (dec0 - dec1); return stockIsToken0 ? raw : 1 / raw }

// Every stock pool on a chain against its stablecoin, with price, liquidity and the day's move.
export async function pools(chainKey) {
  const ch = CHAINS[chainKey]
  const c = clientFor(ch)
  const stocks = stocksOn(ch.id)
  const combos = stocks.flatMap((s) => ch.tiers.map((tier) => ({ s, tier })))
  const found = await c.multicall({ multicallAddress: MULTICALL3, batchSize: 4096, contracts: combos.map(({ s, tier }) => ({ address: ch.factory, abi: factoryAbi, functionName: 'getPool', args: [s.address, ch.quote.address, tier] })) })
  const cands = combos.map((x, i) => ({ ...x, address: found[i].status === 'success' ? found[i].result : undefined })).filter((x) => x.address && x.address !== '0x0000000000000000000000000000000000000000')
  if (!cands.length) return []
  const pa = pcsPoolAbi
  const state = await c.multicall({ multicallAddress: MULTICALL3, batchSize: 4096, contracts: cands.flatMap((p) => [{ address: p.address, abi: pa, functionName: 'liquidity' }, { address: p.address, abi: pa, functionName: 'slot0' }, { address: p.address, abi: pa, functionName: 'fee' }]) })
  const m = await market(ch.dexscreener, cands.map((p) => p.address))
  const out = []
  cands.forEach((p, i) => {
    const liq = state[i * 3], s0 = state[i * 3 + 1], f = state[i * 3 + 2]
    if (liq.status !== 'success' || s0.status !== 'success' || liq.result === 0n) return
    const stockIsToken0 = lc(p.s.address) < lc(ch.quote.address)
    const price = stockIsToken0 ? sqrtToPrice(s0.result[0], p.s.decimals, ch.quote.decimals, true) : sqrtToPrice(s0.result[0], ch.quote.decimals, p.s.decimals, false)
    const mk = m.get(lc(p.address))
    out.push({ chain: ch.name, chainId: ch.id, ticker: p.s.ticker, name: p.s.name, token: p.s.address, pool: p.address, quote: ch.quote.symbol, fee: f.status === 'success' ? Number(f.result) : p.tier, dex: ch.dex, priceUsd: mk?.priceUsd || price, liquidityUsd: mk?.liquidityUsd ?? 0, volume24hUsd: mk?.volume24hUsd ?? 0, priceChange24h: mk?.priceChange24h ?? null, liquidity: liq.result.toString(), explorer: `${ch.explorer}/address/${p.address}` })
  })
  return out.sort((a, b) => b.liquidityUsd - a.liquidityUsd)
}

// Every index on a chain: components, units, weights, NAV and TVL at the pools.
export async function indexes(chainKey) {
  const ch = CHAINS[chainKey]
  if (!isAddr(ch.indexFactory)) return []
  const c = clientFor(ch)
  const list = await c.readContract({ address: ch.indexFactory, abi: indexFactoryAbi, functionName: 'all' })
  if (!list.length) return []
  const ps = await pools(chainKey)
  const best = new Map(); for (const p of ps) { const k = lc(p.token); if (!best.has(k) || best.get(k).liquidityUsd < p.liquidityUsd) best.set(k, p) }
  const res = await c.multicall({ multicallAddress: MULTICALL3, batchSize: 4096, contracts: list.flatMap((address) => [{ address, abi: indexAbi, functionName: 'name' }, { address, abi: indexAbi, functionName: 'symbol' }, { address, abi: indexAbi, functionName: 'totalSupply' }, { address, abi: indexAbi, functionName: 'maxSupply' }, { address, abi: indexAbi, functionName: 'components' }]) })
  const stocks = new Map(stocksOn(ch.id).map((s) => [lc(s.address), s]))
  return list.map((address, i) => {
    const at = (k, fb) => (res[i * 5 + k].status === 'success' ? res[i * 5 + k].result : fb)
    const [tokens, units] = at(4, [[], []])
    const components = tokens.map((token, k) => { const s = stocks.get(lc(token)); const p = best.get(lc(token)); const u = num(units[k], s?.decimals ?? 18); const value = u * (p?.priceUsd ?? 0); return { ticker: s?.ticker ?? null, token, unitsPerShare: u, priceUsd: p?.priceUsd ?? null, valuePerShareUsd: value, pool: p?.pool ?? null } })
    const nav = components.reduce((s, x) => s + x.valuePerShareUsd, 0)
    for (const x of components) x.weight = nav > 0 ? x.valuePerShareUsd / nav : 0
    const supply = num(at(2, 0n), 18)
    return { chain: ch.name, chainId: ch.id, address, name: at(0, 'Index'), symbol: at(1, '?'), totalSupply: supply, maxSupply: num(at(3, 0n), 18), navUsd: nav, tvlUsd: nav * supply, components, explorer: `${ch.explorer}/address/${address}`, page: 'https://rodra.xyz/index' }
  })
}

// ---- Candles: daily OHLCV of one pool from GeckoTerminal's public API, kept for thirty minutes per pool so the
// site's charts and backtests never hit its rate limit. [unix, open, high, low, close, volumeUsd], oldest first.
const GT_NETWORK = { bsc: 'bsc' }
// One call to GeckoTerminal at a time, a little over two seconds apart, to stay under its public limit.
let gtChain = Promise.resolve()
const gtFetch = (url) => { const run = gtChain.then(async () => { let r = await fetch(url, { headers: { accept: 'application/json' } }); if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 61_000)); r = await fetch(url, { headers: { accept: 'application/json' } }) } await new Promise((ok) => setTimeout(ok, 2600)); return r }); gtChain = run.catch(() => {}); return run }
export async function candles(chainKey, pool) {
  const r = await gtFetch(`https://api.geckoterminal.com/api/v2/networks/${GT_NETWORK[chainKey]}/pools/${pool}/ohlcv/day?limit=180&currency=usd`)
  if (!r.ok) throw new Error(`candles ${r.status}`)
  const j = await r.json()
  const list = (j?.data?.attributes?.ohlcv_list ?? []).map((x) => x.map(Number)).sort((a, b) => a[0] - b[0])
  return { chain: chainKey, pool, interval: 'day', candles: list }
}
const CANDLES = /^\/api\/candles\/(bsc)\/(0x[0-9a-fA-F]{40})$/
const TTL_OF = (path) => (CANDLES.test(path) ? 30 * 60_000 : 60_000)
const readerFor = (path) => { if (READERS[path]) return READERS[path]; const m = path.match(CANDLES); return m ? () => candles(m[1], m[2]) : null }

// ---- the routes, with a sixty-second cache and one in-flight read per key ----
const TTL = 60_000
const cache = new Map()
const READERS = {
  '/api': async () => ({ name: 'Rodra API', cache: 'sixty seconds', chain: 'BNB Chain', endpoints: ['/api/indexes', '/api/pools', '/api/assets', '/api/contracts', '/api/candles/bsc/{pool}', '/api/pq/key'], signatures: 'Every response carries an ML-DSA-65 (NIST FIPS 204) signature of its body in the x-pq-sig header; verify it with the public key at /api/pq/key.' }),
  '/api/indexes': () => indexes('bsc'),
  '/api/pools': () => pools('bsc'),
  '/api/assets': async () => assets(),
  '/api/contracts': async () => contractsRegistry(),
}
export function isApiPath(path) { return Object.prototype.hasOwnProperty.call(READERS, path) || CANDLES.test(path) }
export async function apiRead(path) {
  const hit = cache.get(path)
  const now = Date.now()
  if (hit && now - hit.at < TTL_OF(path)) return { status: 200, body: hit.body, age: Math.round((now - hit.at) / 1000) }
  if (hit?.inflight) return hit.inflight
  const inflight = readerFor(path)().then((v) => { const body = JSON.stringify({ ok: true, readAt: new Date().toISOString(), data: json(v) }); cache.set(path, { at: Date.now(), body }); return { status: 200, body, age: 0 } }).catch((e) => { if (hit?.body) { cache.set(path, { at: Date.now() - TTL_OF(path) + 300_000, body: hit.body }); return { status: 200, body: hit.body, age: Math.round((Date.now() - hit.at) / 1000) } } cache.delete(path); return { status: 502, body: JSON.stringify({ ok: false, error: String(e?.shortMessage ?? e?.message ?? e).slice(0, 200) }), age: 0 } })
  cache.set(path, { ...(hit ?? {}), inflight })
  return inflight
}
