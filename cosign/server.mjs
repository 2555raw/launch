// Serves the built site and its small API:
//   GET  /api/config  contract addresses
//   GET  /api/prices  live prices and what each basket holds
//   POST /api/rpc     read-only calls to Robinhood Chain
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { gzipSync } from 'node:zlib'
import { decodeFunctionResult, encodeFunctionData, parseAbi } from 'viem'

const ROOT = resolve(import.meta.dirname, 'dist')
const PORT = Number(process.env.PORT ?? 8080)
const RPC = process.env.RPC_URL ?? 'https://rpc.mainnet.chain.robinhood.com'
const KYBER = 'https://aggregator-api.kyberswap.com/robinhood/api/v1/routes'
const USDG = '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168'
const ETH = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE'

// The live contracts on Robinhood Chain. Without `desk` the site works but says that buying isn't open.
const SITE = JSON.parse(readFileSync(join(import.meta.dirname, 'contracts.json'), 'utf8'))
const { tokens: TOKENS } = JSON.parse(readFileSync(join(import.meta.dirname, 'src/data.json'), 'utf8'))
const ABI = parseAbi(['function tokens() view returns (address[])', 'function needed(uint256) view returns (uint256[])'])
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function chain(calls) {
  const r = await fetch(RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(calls),
    signal: AbortSignal.timeout(15_000),
  })
  return { status: r.status, text: await r.text() }
}

// ---- Prices: every token is quoted against USDG in turn, slowly enough for the price service's limits.
const prices = {}
let snapshot = { at: 0 }

async function amountOut(tokenIn, tokenOut, amount) {
  const r = await fetch(`${KYBER}?tokenIn=${tokenIn}&tokenOut=${tokenOut}&amountIn=${amount}&excludeRFQSources=true`, {
    headers: { 'x-client-id': 'cosign' },
    signal: AbortSignal.timeout(10_000),
  })
  if (!r.ok) throw new Error(String(r.status))
  const out = Number((await r.json()).data?.routeSummary?.amountOut)
  if (!(out > 0)) throw new Error('empty')
  return out
}

/** The middle between what $100 buys and what selling that back gives. */
async function quoteOne(symbol) {
  const token = symbol === 'ETH' ? ETH : TOKENS[symbol].address
  const bought = await amountOut(USDG, token, 100_000_000n)
  const back = await amountOut(token, USDG, BigInt(Math.floor(bought)))
  prices[symbol] = (100 + back / 1e6) / 2 / (bought / 1e18)
}

async function readBaskets() {
  const ids = Object.keys(SITE.baskets)
  const call = (to, functionName, args) => ({ method: 'eth_call', params: [{ to, data: encodeFunctionData({ abi: ABI, functionName, args }) }, 'latest'] })
  const calls = ids.flatMap((id) => [call(SITE.baskets[id], 'tokens'), call(SITE.baskets[id], 'needed', [10n ** 18n])])
  const { text } = await chain(calls.map((c, id) => ({ jsonrpc: '2.0', id, ...c })))
  const result = []
  for (const r of JSON.parse(text)) result[r.id] = r.result
  const symbol = Object.fromEntries(Object.entries(TOKENS).map(([s, t]) => [t.address.toLowerCase(), s]))
  const baskets = {}
  ids.forEach((id, i) => {
    if (!result[2 * i] || !result[2 * i + 1]) return
    const list = decodeFunctionResult({ abi: ABI, functionName: 'tokens', data: result[2 * i] })
    const need = decodeFunctionResult({ abi: ABI, functionName: 'needed', data: result[2 * i + 1] })
    const parts = list.map((a, k) => ({ s: symbol[a.toLowerCase()], v: (Number(need[k]) / 1e18) * prices[symbol[a.toLowerCase()]] }))
    const price = parts.reduce((a, p) => a + p.v, 0)
    // A basket with a stock we can't price is left out rather than shown wrong.
    if (price > 0) baskets[id] = { price, holdings: parts.map((p) => ({ s: p.s, w: (100 * p.v) / price })), changing: null }
  })
  return baskets
}

async function keepPrices() {
  const all = ['ETH', ...Object.keys(TOKENS)]
  for (;;) {
    for (let i = 0; i < all.length; i += 3) {
      await Promise.all(all.slice(i, i + 3).map((s) => quoteOne(s).catch((e) => console.warn(`price ${s}:`, e.message))))
      await sleep(2500)
    }
    try {
      if (prices.ETH) snapshot = { at: Date.now(), baskets: await readBaskets(), prices: { ...prices } }
    } catch (e) {
      console.warn('baskets:', e.message)
    }
  }
}

// ---- RPC: only what the site itself needs, and never anything that sends a transaction.
const METHODS = new Set(['eth_call', 'eth_estimateGas', 'eth_getBalance', 'eth_getTransactionReceipt', 'eth_chainId', 'eth_gasPrice', 'eth_getTransactionByHash', 'eth_getBlockByNumber'])
const hits = new Map()
setInterval(() => hits.clear(), 10_000).unref()

async function proxyRpc(req, res) {
  // The last address is the one our own proxy added; earlier ones can be made up by the caller.
  const who = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress).split(',').at(-1).trim()
  const n = (hits.get(who) ?? 0) + 1
  hits.set(who, n)
  if (n > 120) return json(req, res, 429, { error: 'Too many requests' })
  let body = ''
  for await (const part of req) {
    body += part
    if (body.length > 400_000) return json(req, res, 413, { error: 'Too large' })
  }
  let calls
  try { calls = JSON.parse(body) } catch { return json(req, res, 400, { error: 'Bad request' }) }
  const list = Array.isArray(calls) ? calls : [calls]
  if (!list.length || list.length > 50 || !list.every((c) => METHODS.has(c?.method) && Array.isArray(c.params)))
    return json(req, res, 400, { error: 'Bad request' })
  const out = list.map((c, id) => ({ jsonrpc: '2.0', id, method: c.method, params: c.params }))
  const r = await chain(Array.isArray(calls) ? out : out[0])
  res.writeHead(r.status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
  res.end(r.text)
}

// ---- HTTP
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' }
const HEADERS = {
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' https://aggregator-api.kyberswap.com; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'strict-transport-security': 'max-age=31536000',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
}
function reply(req, res, status, headers, body) {
  const zip = /text|json|svg/.test(headers['content-type']) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')
  const out = zip ? gzipSync(body) : body
  res.writeHead(status, { ...headers, vary: 'accept-encoding', ...(zip ? { 'content-encoding': 'gzip' } : {}), 'content-length': Buffer.byteLength(out) })
  res.end(req.method === 'HEAD' ? undefined : out)
}
const json = (req, res, status, data) =>
  reply(req, res, status, { 'content-type': 'application/json', 'cache-control': 'no-store' }, JSON.stringify(data))

async function handle(req, res) {
  for (const [k, v] of Object.entries(HEADERS)) res.setHeader(k, v)
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (path === '/api/rpc' && req.method === 'POST') return proxyRpc(req, res)
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(req, res, 405, { error: 'Not allowed' })
  if (path === '/api/config') return json(req, res, 200, SITE)
  if (path === '/api/prices') return json(req, res, 200, snapshot)
  if (path.startsWith('/api/')) return json(req, res, 404, { error: 'Not found' })
  const file = normalize(join(ROOT, path === '/' ? 'index.html' : path))
  if (!file.startsWith(ROOT + sep)) return json(req, res, 404, { error: 'Not found' })
  const data = await readFile(file).catch(() => null)
  if (!data) return json(req, res, 404, { error: 'Not found' })
  const hashed = file.startsWith(join(ROOT, 'assets') + sep)
  reply(req, res, 200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache' }, data)
}

http.createServer((req, res) => {
  handle(req, res).catch((e) => {
    console.warn(req.url, e.message)
    if (!res.headersSent) json(req, res, e instanceof URIError ? 400 : 502, { error: 'Unavailable' })
    else res.end()
  })
}).listen(PORT, () => console.log(`http://localhost:${PORT}`))
if (SITE.desk) void keepPrices()
