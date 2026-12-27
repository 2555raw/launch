// The Assetria API: the same reads the site makes in the browser, made by the server and served as JSON with a
// sixty-second cache. Nothing is stored; every call reads the chain (and the aggregator's public record) again
// when the cache expires. Used by server.mjs.
import { createPublicClient, http, formatUnits, parseAbi } from 'viem'
import { readFileSync } from 'node:fs'

const MULTICALL3 = '0xcA11bde05977b3631167028862bE2a173976CA11'
const CHAINS = {
  robinhood: { id: 4663, name: 'Robinhood Chain', rpc: process.env.RPC || 'https://rpc.mainnet.chain.robinhood.com/', dex: 'uniswap-v3', factory: '0x1f7d7550B1b028f7571E69A784071F0205FD2EfA', tiers: [100, 500, 3000, 10000], quote: { address: '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168', symbol: 'USDG', decimals: 6 }, dexscreener: 'robinhood', explorer: 'https://robin.etherscan.io' },
  base: { id: 8453, name: 'Base', rpc: process.env.BASE_RPC || 'https://base-rpc.publicnode.com', dex: 'slipstream', factory: '0xf8f2eB4940CFE7d13603DDDD87f123820Fc061Ef', tiers: [1, 10, 50, 100, 200], quote: { address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', symbol: 'USDC', decimals: 6 }, dexscreener: 'base', explorer: 'https://basescan.org' },
}
const clientFor = (ch) => createPublicClient({ chain: { id: ch.id, name: ch.name, nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [ch.rpc] } } }, transport: http(ch.rpc, { retryCount: 2, retryDelay: 800, timeout: 30_000 }) })
const factoryAbi = parseAbi(['function getPool(address,address,uint24) view returns (address)'])
const clFactoryAbi = parseAbi(['function getPool(address,address,int24) view returns (address)'])
const poolAbi = parseAbi(['function liquidity() view returns (uint128)', 'function slot0() view returns (uint160,int24,uint16,uint16,uint16,uint8,bool)', 'function fee() view returns (uint24)'])
const clPoolAbi = parseAbi(['function liquidity() view returns (uint128)', 'function slot0() view returns (uint160,int24,uint16,uint16,uint16,bool)', 'function fee() view returns (uint24)'])
const lc = (a) => String(a).toLowerCase()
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
  const found = await c.multicall({ multicallAddress: MULTICALL3, batchSize: 4096, contracts: combos.map(({ s, tier }) => (ch.dex === 'slipstream' ? { address: ch.factory, abi: clFactoryAbi, functionName: 'getPool', args: [s.address, ch.quote.address, tier] } : { address: ch.factory, abi: factoryAbi, functionName: 'getPool', args: [s.address, ch.quote.address, tier] })) })
  const cands = combos.map((x, i) => ({ ...x, address: found[i].status === 'success' ? found[i].result : undefined })).filter((x) => x.address && x.address !== '0x0000000000000000000000000000000000000000')
  if (!cands.length) return []
  const pa = ch.dex === 'slipstream' ? clPoolAbi : poolAbi
  const state = await c.multicall({ multicallAddress: MULTICALL3, batchSize: 4096, contracts: cands.flatMap((p) => [{ address: p.address, abi: pa, functionName: 'liquidity' }, { address: p.address, abi: pa, functionName: 'slot0' }, { address: p.address, abi: pa, functionName: 'fee' }]) })
  const m = await market(ch.dexscreener, cands.map((p) => p.address))
  const out = []
  cands.forEach((p, i) => {
    const liq = state[i * 3], s0 = state[i * 3 + 1], f = state[i * 3 + 2]
    if (liq.status !== 'success' || s0.status !== 'success' || liq.result === 0n) return
    const stockIsToken0 = lc(p.s.address) < lc(ch.quote.address)
    const price = stockIsToken0 ? sqrtToPrice(s0.result[0], p.s.decimals, ch.quote.decimals, true) : sqrtToPrice(s0.result[0], ch.quote.decimals, p.s.decimals, false)
    const mk = m.get(lc(p.address))
    out.push({ chain: ch.name, chainId: ch.id, ticker: p.s.ticker, name: p.s.name, token: p.s.address, pool: p.address, quote: ch.quote.symbol, fee: f.status === 'success' ? Number(f.result) : (ch.dex === 'uniswap-v3' ? p.tier : 0), tickSpacing: ch.dex === 'slipstream' ? p.tier : undefined, dex: ch.dex, priceUsd: mk?.priceUsd || price, liquidityUsd: mk?.liquidityUsd ?? 0, volume24hUsd: mk?.volume24hUsd ?? 0, priceChange24h: mk?.priceChange24h ?? null, liquidity: liq.result.toString(), explorer: `${ch.explorer}/address/${p.address}` })
  })
  return out.sort((a, b) => b.liquidityUsd - a.liquidityUsd)
}

// ---- Candles: daily OHLCV of one pool from GeckoTerminal's public API, kept for thirty minutes per pool so the
// site's charts and backtests never hit its rate limit. [unix, open, high, low, close, volumeUsd], oldest first.
const GT_NETWORK = { robinhood: 'robinhood', base: 'base' }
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
const CANDLES = /^\/api\/candles\/(robinhood|base)\/(0x[0-9a-fA-F]{40})$/
const TTL_OF = (path) => (CANDLES.test(path) ? 30 * 60_000 : 60_000)
const readerFor = (path) => { if (READERS[path]) return READERS[path]; const m = path.match(CANDLES); return m ? () => candles(m[1], m[2]) : null }

// ---- the routes, with a sixty-second cache and one in-flight read per key ----
const TTL = 60_000
const cache = new Map()
const READERS = {
  '/api': async () => ({ name: 'Assetria API', cache: 'sixty seconds', endpoints: ['/api/pools', '/api/pools/base', '/api/assets', '/api/candles/{robinhood|base}/{pool}', '/api/pq/key'], signatures: 'Every response carries an ML-DSA-65 (NIST FIPS 204) signature of its body in the x-pq-sig header; verify it with the public key at /api/pq/key.' }),
  '/api/pools': () => pools('robinhood'),
  '/api/pools/base': () => pools('base'),
  '/api/assets': async () => assets(),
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
