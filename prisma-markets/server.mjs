// Serves the built site and the read-only /api. Static files come from dist/ with long cache headers for
// hashed assets, gzip for text, and the SPA fallback to index.html.
import http from 'node:http'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { brotliCompress, brotliCompressSync, constants as zc, gzipSync } from 'node:zlib'
import { readdirSync } from 'node:fs'
import { apiRead, isApiPath } from './scripts/api-lib.mjs'
import { pushKey, pushPass, subscribe as pushSubscribe, unsubscribe as pushUnsubscribe, test as pushTest } from './scripts/push-lib.mjs'
import { pqKey, pqOpen, pqSign } from './scripts/pq-lib.mjs'
import { createHash } from 'node:crypto'
import { signedQuote } from './scripts/quote-proxy.mjs'
import { proxyImage } from './scripts/img-proxy.mjs'
import { startOrdersKeeper } from './scripts/orders-keeper.mjs'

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
  const accept = req.headers['accept-encoding'] ?? ''
  const enc = !COMPRESS.has(ext) ? null : /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : null
  if (enc) {
    // Brotli where the browser takes it (smaller than gzip), compressed once per file and kept in memory.
    const k = enc + ':' + file
    let buf = gz.get(k)
    if (!buf) {
      const raw = readFileSync(file)
      buf = enc === 'br' ? brotliCompressSync(raw, { params: { [zc.BROTLI_PARAM_QUALITY]: 11, [zc.BROTLI_PARAM_SIZE_HINT]: raw.length } }) : gzipSync(raw, { level: 9 })
      if (gz.size > 1000) gz.clear()
      gz.set(k, buf)
    }
    res.writeHead(status, { ...headers, 'content-encoding': enc, 'content-length': buf.length, vary: 'accept-encoding' })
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
const server = http.createServer((req, res) => {
  for (const [k, v] of Object.entries(SECURITY)) res.setHeader(k, v)
  res.setHeader('content-security-policy', "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'")
  if (String(req.headers['x-forwarded-proto'] ?? '').startsWith('https')) res.setHeader('strict-transport-security', 'max-age=31536000; includeSubDomains')
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' }); return res.end() }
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
  if (req.method === 'GET' && req.url === '/sitemap.xml') {
    const urls = ['/', '/assets', ...PAGES.map(([p]) => p).filter((p) => p !== '/assets')]
    res.writeHead(200, { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' })
    return res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>https://assetria.xyz${u}</loc></url>`).join('\n')}\n</urlset>\n`)
  }
  if (req.method === 'GET' && req.url === '/api/push/key') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ key: pushKey() })) }
  if (req.method === 'GET' && req.url.startsWith('/api/quote?')) {
    const ip = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? '').split(',')[0].trim()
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
  ['/quantum', 'Quantum security', 'Every price and chart signed with ML-DSA-65, NIST’s post-quantum standard, and verified in your browser. Check your wallet’s quantum exposure.'],
  ['/changelog', 'What’s new', 'Everything Assetria ships that you can see, newest first.'],
  ['/assets', 'All tokenized assets', 'Tokenized stocks, ETFs, commodities and treasuries from every issuer, side by side, with the best price across every chain.'],
  ['/orders', 'Limit orders', 'Buy a tokenized stock at your price or lower, or sell it at your price or higher, from your own wallet.'],
  ['/yield', 'Asset Yield', 'Put tokenized stocks to work in their Uniswap pools, or park USDG in savings, from your own wallet.'],
  ['/rwa-pools', 'Tokenized Pools', 'Every pool for tokenized stocks on Robinhood Chain, with its liquidity, volume and fees.'],
  ['/watchlist', 'Watchlist', 'The tokenized assets you follow, in one list.'],
  ['/issuers', 'Issuers', 'Every issuer of tokenized assets, side by side.'],
  ['/portfolio', 'Portfolio', 'Everything you hold, across every chain.'],
  ['/docs', 'Docs', 'How Assetria works.'],
  ['/terms', 'Terms of Service', 'The terms on which you may use Assetria.'],
  ['/privacy', 'Privacy Policy', 'How Assetria handles information.'],
]
let assetIndex = null
function assetMeta(ticker) {
  try {
    if (!assetIndex) assetIndex = new Map(JSON.parse(readFileSync(join(ROOT, 'api', 'assets.json'), 'utf8')).assets.map((a) => [a.ticker.toUpperCase(), a]))
    const a = assetIndex.get(ticker.toUpperCase())
    if (!a) return null
    return [`${a.name} (${a.ticker})`, `Buy tokenized ${a.name} from ${a.issuers.join(', ')}, with the best route across every chain. Non-custodial.`]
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
    const full = `${title} · Assetria`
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
server.listen(PORT, () => { console.log(`assetria serving ${ROOT} on :${PORT}`); if (!process.env.NO_WARM) setTimeout(warmCandles, 20_000); setInterval(() => pushPass((m) => console.log(`[push] ${m}`)).catch(() => {}), 90_000) })
// Keep every stock pool's daily candles in the cache, so charts, backtests and the league load at once. The fetches
// are paced inside the API library; a full round takes a few minutes and runs every twenty-five.
async function warmCandles() {
  for (const chain of ['robinhood', 'base']) {
    try {
      const r = JSON.parse((await apiRead(chain === 'base' ? '/api/pools/base' : '/api/pools')).body)
      for (const p of r.data ?? []) await apiRead(`/api/candles/${chain}/${p.pool}`).catch(() => {})
    } catch { /* next round */ }
  }
  setTimeout(warmCandles, 25 * 60_000)
}

startOrdersKeeper()

// Compress the built JS, CSS and HTML once at boot, off the main thread, so no visitor waits for it.
for (const f of ['index.html', ...readdirSync(join(ROOT, 'assets')).map((n) => 'assets/' + n)]) {
  const file = join(ROOT, f)
  if (!COMPRESS.has(extname(file))) continue
  const raw = readFileSync(file)
  brotliCompress(raw, { params: { [zc.BROTLI_PARAM_QUALITY]: 11, [zc.BROTLI_PARAM_SIZE_HINT]: raw.length } }, (e, buf) => { if (!e) gz.set('br:' + file, buf) })
}
