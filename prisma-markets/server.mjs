// Serves the built site and runs the Auto-Invest, Orders, Vaults and Agent executors every ten minutes from the same process.
// Static files come from dist/ with long cache headers for hashed assets, gzip for text, and the SPA
// fallback to index.html. The executor only runs when an executor key and a contract address exist.
import http from 'node:http'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { runOnce, runOrdersOnce, runVaultsOnce, runAgentOnce, runIndexPlansOnce, executorBalance, refuelIfNeeded } from './scripts/executor-lib.mjs'
import { AUTOINVEST_ADDRESS as BUILT_IN, BASE_AUTOINVEST_ADDRESS as BASE_AUTOINVEST_BUILT_IN } from './scripts/autoinvest-address.mjs'
import { ORDERS_ADDRESS as ORDERS_BUILT_IN, BASE_ORDERS_ADDRESS as BASE_ORDERS_BUILT_IN } from './scripts/orders-address.mjs'
import { VAULTS_ADDRESS as VAULTS_BUILT_IN, BASE_VAULTS_ADDRESS as BASE_VAULTS_BUILT_IN } from './scripts/vaults-address.mjs'
import { AGENT_ADDRESS as AGENT_BUILT_IN } from './scripts/agent-address.mjs'
import { apiRead, isApiPath } from './scripts/api-lib.mjs'
import { relayClaim } from './scripts/gift-relay.mjs'
import { pushKey, pushPass, subscribe as pushSubscribe, unsubscribe as pushUnsubscribe, test as pushTest } from './scripts/push-lib.mjs'
import { pqKey, pqOpen, pqSign } from './scripts/pq-lib.mjs'
import { createHash } from 'node:crypto'
import { signedQuote } from './scripts/quote-proxy.mjs'
import { proxyImage } from './scripts/img-proxy.mjs'
import { INDEX_PLANS_ADDRESS as INDEX_PLANS_BUILT_IN } from './scripts/index-plans-address.mjs'

const ROOT = resolve('dist')
const PORT = Number(process.env.PORT ?? 8080)
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.webmanifest': 'application/manifest+json', '.map': 'application/json', '.mp4': 'video/mp4' }
const COMPRESS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.xml', '.webmanifest', '.map'])
const gz = new Map()
const API_DIR = join(ROOT, 'api') + '/'

function send(req, res, file, status = 200) {
  const ext = extname(file).toLowerCase()
  const type = TYPES[ext] ?? 'application/octet-stream'
  const immutable = /\/assets\//.test(file) || /\/img\//.test(file) || /\/logos\//.test(file) || /\.(woff2?|png|webp|svg|mp4)$/.test(file)
  const headers = { 'content-type': type, 'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff' }
  // The site's own data files are signed like the API, so the browser can check them before use.
  if (ext === '.json' && file.startsWith(API_DIR)) Object.assign(headers, pqSign(readFileSync(file)))
  if (COMPRESS.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    let buf = gz.get(file)
    if (!buf) { buf = gzipSync(readFileSync(file)); if (gz.size > 500) gz.clear(); gz.set(file, buf) }
    res.writeHead(status, { ...headers, 'content-encoding': 'gzip', 'content-length': buf.length, vary: 'accept-encoding' })
    return req.method === 'HEAD' ? res.end() : res.end(buf)
  }
  res.writeHead(status, { ...headers, 'content-length': statSync(file).size })
  return req.method === 'HEAD' ? res.end() : createReadStream(file).pipe(res)
}

// A POST body is either plain JSON or a post-quantum envelope (ML-KEM-768 + X25519, AES-256-GCM); an
// envelope's reply is sealed under the same key.
function readBody(raw) {
  let body
  try { body = JSON.parse(raw) } catch { body = null }
  const env = pqOpen(body)
  if (body && body.pq === 1 && !env) return { body: null, seal: (o) => o }
  return env ? { body: env.body, seal: env.seal } : { body, seal: (o) => o }
}

// Security headers on every response: HTTPS only (HSTS, once served over https), no framing of the site
// (clickjacking), no MIME sniffing, a strict referrer, no camera, microphone or location access, and an
// opener policy that keeps wallet pop-ups working.
const SECURITY = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'cross-origin-opener-policy': 'same-origin-allow-popups',
  'x-dns-prefetch-control': 'off',
}
// The caller's IP for rate limits: the right-most X-Forwarded-For entry is the one the platform's proxy
// added, so a client cannot dodge a limit by sending its own X-Forwarded-For with made-up addresses.
const clientIp = (req) => String(req.headers['x-forwarded-for'] ?? '').split(',').map((s) => s.trim()).filter(Boolean).pop() ?? req.socket.remoteAddress ?? ''
const server = http.createServer((req, res) => {
  for (const [k, v] of Object.entries(SECURITY)) res.setHeader(k, v)
  res.setHeader('content-security-policy', "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'")
  if (String(req.headers['x-forwarded-proto'] ?? '').startsWith('https')) res.setHeader('strict-transport-security', 'max-age=31536000; includeSubDomains')
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' }); return res.end() }
  if (req.method === 'POST' && req.url === '/api/gift/claim') {
    let raw = ''
    req.on('data', (d) => { raw += d; if (raw.length > 32768) req.destroy() })
    req.on('end', () => { const { body, seal } = readBody(raw); const ip = clientIp(req); relayClaim(key, ip, body).then((r) => { res.writeHead(r.status, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(seal(r.body))) }) })
    return
  }
  const PUSH = { '/api/push/subscribe': pushSubscribe, '/api/push/unsubscribe': pushUnsubscribe, '/api/push/test': pushTest }
  // Channel check for the Quantum page: opens a sealed envelope and answers, sealed, with a digest of what arrived.
  if (req.method === 'POST' && req.url === '/api/pq/echo') {
    let raw = ''
    req.on('data', (d) => { raw += d; if (raw.length > 4096) req.destroy() })
    req.on('end', () => {
      const env = (() => { try { return JSON.parse(raw) } catch { return null } })()
      const opened = env?.pq === 1 ? pqOpen(env) : null
      if (!opened?.body) { res.writeHead(400, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: 'not a valid sealed envelope' })); return }
      const digest = createHash('sha256').update(JSON.stringify(opened.body)).digest('hex').slice(0, 16)
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      res.end(JSON.stringify(opened.seal({ ok: true, digest, at: Date.now() })))
    })
    return
  }
  if (req.method === 'POST' && PUSH[req.url]) {
    let raw = ''
    req.on('data', (d) => { raw += d; if (raw.length > 32768) req.destroy() })
    req.on('end', () => { const { body, seal } = readBody(raw); Promise.resolve(PUSH[req.url](body)).then((r) => { res.writeHead(r.ok ? 200 : 400, { 'content-type': 'application/json' }); res.end(JSON.stringify(seal(r))) }).catch(() => { res.writeHead(500); res.end() }) })
    return
  }
  if (req.method === 'GET' && req.url === '/api/pq/key') { res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-cache' }); return res.end(JSON.stringify(pqKey())) }
  if (req.method === 'GET' && req.url === '/api/push/key') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ key: pushKey() })) }
  if (req.method === 'GET' && req.url.startsWith('/api/quote?')) {
    const ip = clientIp(req)
    return signedQuote(req.url.slice('/api/quote'.length), ip).then((r) => {
      res.writeHead(r.status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...(r.status === 200 ? pqSign(r.body) : {}) })
      res.end(r.body)
    }).catch(() => { res.writeHead(500); res.end() })
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end() }
  let path
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch { res.writeHead(400); return res.end() }
  if (path.startsWith('/api/img/')) {
    return proxyImage(path.slice('/api/img/'.length)).then((r) => {
      if (r.status !== 200) { res.writeHead(r.status, { 'cache-control': 'public, max-age=600' }); return res.end() }
      res.writeHead(200, { 'content-type': r.type, 'cache-control': 'public, max-age=604800', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'", 'content-length': r.body.length })
      return req.method === 'HEAD' ? res.end() : res.end(r.body)
    })
  }
  // The API: the same reads the site makes, as JSON, cached sixty seconds, open to anyone.
  // Static files under /api (the site's own data, e.g. /api/assets.json) are served as files, not as endpoints.
  const apiKey = path.replace(/\/+$/, '') || '/api'
  if ((path === '/api' || path.startsWith('/api/')) && (isApiPath(apiKey) || !extname(path))) {
    const key = apiKey
    if (!isApiPath(key)) { res.writeHead(404, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' }); return res.end('{"ok":false,"error":"no such endpoint; GET /api lists them"}') }
    return apiRead(key).then((r) => { res.writeHead(r.status, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=60', age: String(r.age), ...(r.status === 200 ? pqSign(r.body) : {}) }); req.method === 'HEAD' ? res.end() : res.end(r.body) }).catch(() => { res.writeHead(500); res.end() })
  }
  const file = normalize(join(ROOT, path))
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end() }
  if (existsSync(file) && statSync(file).isFile()) return send(req, res, file)
  const index = join(file, 'index.html')
  if (existsSync(index)) return index === join(ROOT, 'index.html') ? sendPage(req, res, path) : send(req, res, index)
  // Anything with an extension that is not there is a real 404; everything else is a client route.
  if (extname(path) && !path.endsWith('.html')) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found') }
  return sendPage(req, res, path)
})

// Client routes get index.html with a title, description and absolute share-image URLs for that page, so a
// link shared to X, Telegram or iMessage shows what it points to.
const PAGES = [
  ['/contracts', 'Verify the smart contracts', 'Every smart contract Rodra deploys or sends your transactions to, rebuilt from source and checked byte for byte against the chain in your browser.'],
  ['/quantum/vault', 'Quantum Vault', 'A post-quantum account on BNB Chain: funds move only with a hash-based signature made on your device. Your wallet only pays the gas.'],
  ['/quantum', 'Quantum security', 'Every price and chart signed with ML-DSA-65, NIST’s post-quantum standard, and verified in your browser. Check your wallet’s quantum exposure.'],
  ['/changelog', 'What’s new', 'Everything Rodra ships that you can see, newest first.'],
  ['/assets', 'All tokenized assets', 'Tokenized Chinese stocks and commodities from every issuer, side by side, with the best price on BNB Chain.'],
  ['/rwa-baskets', 'Baskets', 'Build, buy and automate baskets of tokenized assets in one transaction.'],
  ['/issuers', 'Issuers', 'Every issuer of tokenized assets, side by side.'],
  ['/index', 'Index', 'Baskets of tokenized Chinese stocks and commodities as one token on BNB Chain, bought and sold with USDT.'],
  ['/pools', 'Stock Pools', 'Provide liquidity to tokenized stock pools on PancakeSwap v3, BNB Chain.'],
  ['/portfolio', 'Portfolio', 'Everything you hold on BNB Chain.'],
  ['/docs', 'Docs', 'How Rodra works.'],
  ['/terms', 'Terms of Service', 'The terms on which you may use Rodra.'],
  ['/privacy', 'Privacy Policy', 'How Rodra handles information.'],
]
let assetIndex = null
function assetMeta(ticker) {
  try {
    if (!assetIndex) assetIndex = new Map(JSON.parse(readFileSync(join(ROOT, 'api', 'assets.json'), 'utf8')).assets.map((a) => [a.ticker.toUpperCase(), a]))
    const a = assetIndex.get(ticker.toUpperCase())
    if (!a) return null
    return [`${a.name} (${a.ticker})`, `Buy tokenized ${a.name} from ${a.issuers.join(', ')}, on BNB Chain, with the best route. Non-custodial.`]
  } catch { return null }
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
function sendPage(req, res, path) {
  const file = join(ROOT, 'index.html')
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '').split(',')[0].trim()
  const origin = host ? `${String(req.headers['x-forwarded-proto'] ?? 'https').split(',')[0]}://${host}` : ''
  const m = /^\/assets\/([^/]+)$/.exec(path)
  const hit = m ? assetMeta(decodeURIComponent(m[1])) : PAGES.find(([p]) => path === p || path.startsWith(p + '/'))?.slice(1)
  let html = readFileSync(file, 'utf8')
  if (hit) {
    const [title, desc] = hit
    const full = `${title} · Rodra`
    html = html
      .replace(/<title>[^<]*<\/title>/, `<title>${esc(full)}</title>`)
      .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(desc)}`)
      .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(full)}`)
      .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(desc)}`)
  }
  if (origin) html = html.replace(/content="\/brand\/og\.jpg"/g, `content="${origin}/brand/og.jpg"`).replace('<meta property="og:type"', `<meta property="og:url" content="${esc(origin + path)}" />\n    <meta property="og:type"`)
  const headers = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }
  if (/\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    const buf = gzipSync(html)
    res.writeHead(200, { ...headers, 'content-encoding': 'gzip', 'content-length': buf.length, vary: 'accept-encoding' })
    return req.method === 'HEAD' ? res.end() : res.end(buf)
  }
  res.writeHead(200, { ...headers, 'content-length': Buffer.byteLength(html) })
  return req.method === 'HEAD' ? res.end() : res.end(html)
}
server.listen(PORT, () => { console.log(`assetra serving ${ROOT} on :${PORT}`); if (!process.env.NO_WARM) setTimeout(warmCandles, 20_000); setInterval(() => pushPass((m) => console.log(`[push] ${m}`)).catch(() => {}), 90_000) })
// Keep every stock pool's daily candles in the cache, so charts, backtests and the league load at once. The fetches
// are paced inside the API library; a full round takes a few minutes and runs every twenty-five.
async function warmCandles() {
  for (const chain of ['bsc']) {
    try {
      const r = JSON.parse((await apiRead('/api/pools')).body)
      for (const p of r.data ?? []) await apiRead(`/api/candles/${chain}/${p.pool}`).catch(() => {})
    } catch { /* next round */ }
  }
  setTimeout(warmCandles, 25 * 60_000)
}

// ---- executor ----
const key = process.env.EXECUTOR_KEY ?? (existsSync('executor.key') ? readFileSync('executor.key', 'utf8').trim() : '')
const address = process.env.AUTOINVEST_ADDRESS || BUILT_IN
const ordersAddress = process.env.ORDERS_ADDRESS || ORDERS_BUILT_IN
const vaultsAddress = process.env.VAULTS_ADDRESS || VAULTS_BUILT_IN
const agentAddress = process.env.AGENT_ADDRESS || AGENT_BUILT_IN
const baseOrdersAddress = process.env.BASE_ORDERS_ADDRESS || BASE_ORDERS_BUILT_IN
const baseAutoInvestAddress = process.env.BASE_AUTOINVEST_ADDRESS || BASE_AUTOINVEST_BUILT_IN
const baseVaultsAddress = process.env.BASE_VAULTS_ADDRESS || BASE_VAULTS_BUILT_IN
const indexPlansAddress = process.env.INDEX_PLANS_ADDRESS || INDEX_PLANS_BUILT_IN
const BASE_RPC = process.env.BASE_RPC || 'https://mainnet.base.org'
const EVERY = Number(process.env.EXECUTOR_EVERY_MS ?? 10 * 60 * 1000)
if (key && address) {
  let running = false
  const tick = async () => {
    if (running) return
    running = true
    try {
      const r = await runOnce({ rpc: process.env.RPC, address, key, log: (m) => console.log(`[executor] ${m}`) })
      if (r.due) console.log(`[executor] plans ${r.count} · due ${r.due} · sent ${r.sent} · skipped ${r.skipped}`)
      if (ordersAddress) {
        const o = await runOrdersOnce({ rpc: process.env.RPC, address: ordersAddress, key, log: (m) => console.log(`[executor] ${m}`) }).catch((e) => { console.log(`[executor] orders pass failed: ${(e.shortMessage ?? e.message ?? String(e)).slice(0, 160)}`); return null })
        if (o?.due) console.log(`[executor] orders ${o.count} · due ${o.due} · sent ${o.sent} · skipped ${o.skipped}`)
      }
      if (vaultsAddress) {
        const v = await runVaultsOnce({ rpc: process.env.RPC, address: vaultsAddress, key, log: (m) => console.log(`[executor] ${m}`) }).catch((e) => { console.log(`[executor] vaults pass failed: ${(e.shortMessage ?? e.message ?? String(e)).slice(0, 160)}`); return null })
        if (v?.due) console.log(`[executor] vaults ${v.count} · due ${v.due} · sent ${v.sent} · skipped ${v.skipped}`)
      }
      if (baseOrdersAddress) {
        const ob = await runOrdersOnce({ rpc: BASE_RPC, chainId: 8453, address: baseOrdersAddress, key, log: (m) => console.log(`[executor] ${m}`) }).catch((e) => { console.log(`[executor] base orders pass failed: ${(e.shortMessage ?? e.message ?? String(e)).slice(0, 160)}`); return null })
        if (ob?.due) console.log(`[executor] base orders ${ob.count} · due ${ob.due} · sent ${ob.sent} · skipped ${ob.skipped}`)
      }
      if (baseAutoInvestAddress) {
        const ab = await runOnce({ rpc: BASE_RPC, chainId: 8453, address: baseAutoInvestAddress, key, log: (m) => console.log(`[executor] ${m}`) }).catch((e) => { console.log(`[executor] base plans pass failed: ${(e.shortMessage ?? e.message ?? String(e)).slice(0, 160)}`); return null })
        if (ab?.due) console.log(`[executor] base plans ${ab.count} · due ${ab.due} · sent ${ab.sent} · skipped ${ab.skipped}`)
      }
      if (baseVaultsAddress) {
        const vb = await runVaultsOnce({ rpc: BASE_RPC, chainId: 8453, address: baseVaultsAddress, key, log: (m) => console.log(`[executor] ${m}`) }).catch((e) => { console.log(`[executor] base vaults pass failed: ${(e.shortMessage ?? e.message ?? String(e)).slice(0, 160)}`); return null })
        if (vb?.due) console.log(`[executor] base vaults ${vb.count} · due ${vb.due} · sent ${vb.sent} · skipped ${vb.skipped}`)
      }
      if (indexPlansAddress) {
        const ip = await runIndexPlansOnce({ rpc: process.env.RPC, address: indexPlansAddress, key, log: (m) => console.log(`[executor] ${m}`) }).catch((e) => { console.log(`[executor] index plans pass failed: ${(e.shortMessage ?? e.message ?? String(e)).slice(0, 160)}`); return null })
        if (ip?.due) console.log(`[executor] index plans ${ip.count} · due ${ip.due} · sent ${ip.sent} · skipped ${ip.skipped}`)
      }
      if (agentAddress) {
        const a = await runAgentOnce({ rpc: process.env.RPC, address: agentAddress, key, log: (m) => console.log(`[executor] ${m}`) }).catch((e) => { console.log(`[executor] agent pass failed: ${(e.shortMessage ?? e.message ?? String(e)).slice(0, 160)}`); return null })
        if (a?.candidates) console.log(`[executor] mandates ${a.count} · open ${a.open} · candidates ${a.candidates} · sent ${a.sent} · skipped ${a.skipped}`)
      }
      await refuelIfNeeded({ rpc: process.env.RPC, key, log: (m) => console.log(`[executor] ${m}`) }).catch((e) => console.log(`[executor] refuel failed: ${(e.shortMessage ?? e.message ?? String(e)).slice(0, 160)}`))
    } catch (e) {
      console.log(`[executor] pass failed: ${(e.shortMessage ?? e.message ?? String(e)).slice(0, 160)}`)
    } finally { running = false }
  }
  executorBalance({ rpc: process.env.RPC, key }).then((b) => console.log(`[executor] ${b.address} · ${b.eth.toFixed(6)} ETH · contract ${address} · every ${EVERY / 60000} min`)).catch(() => {})
  setTimeout(tick, 15_000)
  setInterval(tick, EVERY)
} else {
  console.log('[executor] off: no key or contract address')
}

